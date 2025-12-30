import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Region, RegionDocument } from './regions.schema';
import { CreateRegionDto } from './dto/create-region.dto';
import {
  Translation,
  TranslationDocument,
} from 'src/translations/translations.schema';
import { Types } from 'mongoose'; // Import Types from mongoose

@Injectable()
export class RegionsService {
  constructor(
    @InjectModel(Region.name) private regionModel: Model<RegionDocument>,
    @InjectModel(Translation.name)
    private translationModel: Model<TranslationDocument>,
  ) {}

  async getDefaultRegionId() {
    try {
      const regionId = await this.regionModel.findOne({ isDefault: true });
      return regionId._id.toString();
    } catch (error) {
      console.log(error);
    }
  }

  async create(createRegionDto: CreateRegionDto, req: any): Promise<any> {
    try {
      // Check if a region with the same regionUrl and regionName already exists
      const existingRegion = await this.regionModel.findOne({
        regionUrl: createRegionDto.regionUrl,
        regionName: createRegionDto.regionName,
      });
      if (existingRegion) {
        throw new Error('Duplicate found');
      }
      const region = new this.regionModel(createRegionDto);
      region.createdBy = req.user._id;
      return region.save();
    } catch (error) {
      throw error;
    }
  }

  async getRegionsTranslationsById(
    id: string,
    languageId: string,
  ): Promise<any> {
    const region: any = await this.regionModel
      .find({ _id: id, status: 'active' })
      .populate('language', 'languageName languageCode _id')
      .select('regionName regionUrl language notes')
      .lean();
    if (region.length === 0) {
      throw new HttpException('region not found', HttpStatus.OK);
    }

    let regionLanguage;

    if (languageId) {
      const languageExists: any = region[0].language.some(
        (language) => language._id.toString() === languageId.toString(),
      );
      if (languageExists) {
        regionLanguage = new Types.ObjectId(languageId);
      } else {
        if (region[0].language && region[0].language.length > 0) {
          regionLanguage = region[0].language[0]._id;
        } else {
          throw new HttpException(
            'No language found for the region',
            HttpStatus.OK,
          );
        }
      }
    } else {
      if (region[0].language && region[0].language.length > 0) {
        regionLanguage = region[0].language[0]._id;
      } else {
        throw new HttpException(
          'No language found for the region',
          HttpStatus.OK,
        );
      }
    }
    const regionsTranslations: any = await this.translationModel.aggregate([
      {
        $match: {
          'translations.languageId': regionLanguage,
        },
      },
      {
        $project: {
          _id: 1,
          labelText: 1,
          value: {
            $arrayElemAt: [
              {
                $map: {
                  input: {
                    $filter: {
                      input: '$translations',
                      as: 'translation',
                      cond: {
                        $eq: ['$$translation.languageId', regionLanguage],
                      },
                    },
                  },
                  as: 'translation',
                  in: '$$translation.value',
                },
              },
              0,
            ],
          },
        },
      },
    ]);

    return { region: region[0], regionsTranslations };
  }

  async getRegions(
    page: number,
    limit: number,
    sort: string,
    search: string,
    status: string,
    languageId: string[],
    sortBy: string,
    showNeutral:boolean
  ): Promise<any> {
    const skip = (page - 1) * limit;
    const filter = {
      deletedAt: null,
    };

    const sortOptions: any = { createdAt: -1 };

    if (sort) {
      sortOptions[sort] = sortBy === 'asc' ? 1 : -1;
    }

    if (search) {
      filter['regionName'] = { $regex: search, $options: 'i' };
    }

    if (status) {
      filter['status'] = { $eq: status };
    }

    if (!showNeutral) {
      filter['isNeutral'] = {$eq:showNeutral}
    }

    if (languageId && languageId.length > 0) {
      filter['language'] = { $in: languageId };
    }

    const regionsQuery = this.regionModel
      .find(filter)
      .sort(sortOptions)
      .populate('language')
      .skip(skip)
      .limit(limit);

    const regionsPromise = regionsQuery.exec();
    const totalCountPromise = this.regionModel.countDocuments(filter).exec();

    const [data, totalCount] = await Promise.all([
      regionsPromise,
      totalCountPromise,
    ]);

    return { data, totalCount };
  }

  async deleteRegion(id: string): Promise<any> {
    const region = await this.regionModel.findById(id);

    if (!region) {
      throw new HttpException('Region not found', HttpStatus.OK);
    }

    if (region.isNeutral) {
      throw new HttpException(
        `${region.regionName} is the region alloted For Scheduled additions of products and cannot be deleted.`,
        HttpStatus.OK,
      );
    }

    if (region.isDefault) {
      throw new HttpException(
        `${region.regionName} is the default region and cannot be deleted.`,
        HttpStatus.OK,
      );
    }

    await this.regionModel.findByIdAndDelete(id);
    return;
  }

  async updateRegionById(
    id: string,
    updateRegionDto: any,
  ): Promise<RegionDocument> {
    const region = await this.regionModel.findById(id).lean();

    if (!region) {
      throw new HttpException('region not found', HttpStatus.OK);
    }

    // Check for duplicate regionUrl and regionName
    const duplicateRegion = await this.regionModel
      .findOne({
        regionUrl: updateRegionDto.regionUrl,
        regionName: updateRegionDto.regionName,
        _id: { $ne: id }, // Exclude the current region being updated
      })
      .lean();

    if (duplicateRegion) {
      throw new HttpException(
        'Duplicate regionUrl and regionName found',
        HttpStatus.OK,
      );
    }

    if (updateRegionDto.isDefault) {
      if (region.status === 'inactive') {
        throw new HttpException(
          `${region.regionName} is the inactive region and cannot be default.`,
          HttpStatus.OK,
        );
      }
      await this.regionModel.updateMany({}, { $set: { isDefault: false } });
    }

    if (updateRegionDto.status === 'inactive') {
      if (region.isDefault) {
        throw new HttpException(
          `${region.regionName} is the default region and cannot be inactive.`,
          HttpStatus.OK,
        );
      }
    }

    if (updateRegionDto.status === 'inactive') {
      if (region.isNeutral) {
        throw new HttpException(
          `${region.regionName} is the region for adding common products and cannot be inactive.`,
          HttpStatus.OK,
        );
      }
    }

    if (updateRegionDto.isDefault) {
      if (region.isNeutral) {
        throw new HttpException(
          `${region.regionName} is the region for adding common products and cannot be default.`,
          HttpStatus.OK,
        );
      }
    }
    return await this.regionModel.findByIdAndUpdate(id, updateRegionDto, {
      new: true,
    });
  }

  async getRegionById(id: string): Promise<any> {
    const region = await this.regionModel
      .findById(id)
      .populate('language')
      .lean();
    if (!region) {
      throw new HttpException('region not found', HttpStatus.OK);
    }

    return region;
  }
}

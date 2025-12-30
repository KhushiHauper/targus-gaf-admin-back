import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Unit, UnitDocument } from './units.schema';
import { Attribute, AttributeDocument } from 'src/attributes/attributes.schema';
import { Model } from 'mongoose';

@Injectable()
export class UnitsService {
  constructor(
    @InjectModel(Unit.name) private unitModel: Model<UnitDocument>,
    @InjectModel(Attribute.name)
    private attributeModel: Model<AttributeDocument>,
  ) {}

  async create(createUnitDto: any, req: any): Promise<any> {
    try {
      const unitData: any = await this.unitModel
        .findOne({
          symbol: createUnitDto.symbol,
        })
        .lean();
      if (unitData) {
        createUnitDto.createdBy = req.user._id;
        createUnitDto.isSelected = true;
        return await this.unitModel.findOneAndUpdate(
          { symbol: createUnitDto.symbol },
          createUnitDto,
          { new: true },
        );
      }
      const unit: any = new this.unitModel(createUnitDto);
      unit.createdBy = req.user._id;
      unit.isSelected = true;
      unit.isCustom = true;
      return unit.save();
    } catch (error) {
      throw error;
    }
  }

  async getUnits(
    page: number,
    limit: number,
    sort: string,
    search: string,
    status: string,
    region: string[],
    sortBy: string,
  ): Promise<any> {
    const skip = (page - 1) * limit;
    const filter = {
      isSelected: true,
    };

    const sortOptions: any = { isSelected: -1 };

    if (sort) {
      sortOptions[sort] = sortBy === 'asc' ? -1 : 1;
    }

    if (search) {
      filter['name'] = { $regex: search, $options: 'i' };
    }

    if (status) {
      filter['status'] = { $eq: status };
    }

    if (region && region.length > 0) {
      filter['regions'] = { $in: region };
    }

    const unitsQuery = this.unitModel
      .find(filter)
      .sort(sortOptions)
      .populate('regions')
      .populate('createdBy')
      .skip(skip)
      .limit(limit);

    const unitsPromise = unitsQuery.exec();
    const totalCountPromise = this.unitModel.countDocuments(filter).exec();

    const [data, totalCount] = await Promise.all([
      unitsPromise,
      totalCountPromise,
    ]);

    return { data, totalCount };
  }

  async getUnitsFromDB(search: string): Promise<any> {
    const filter = {};

    if (search) {
      filter['name'] = { $regex: search, $options: 'i' };
    }
    const unit = await this.unitModel
      .find(filter, { _id: 0, id: '$_id' })
      .select('name symbol unitType regions supportedValues isSelected status')
      .populate('regions')
      .populate('createdBy')
      .sort({ isSelected: -1 })
      .lean();

    return unit;
  }

  async deleteUnit(id: string): Promise<any> {
    const unit = await this.unitModel.findById(id);

    if (!unit) {
      throw new HttpException('unit not found', HttpStatus.OK);
    }

    const unitExist = await this.attributeModel.exists({
      supportedUnits: { $elemMatch: { $eq: id } },
    });
    if (unitExist) {
      throw new HttpException(
        'Unit is used in attributes and cannot be deleted',
        HttpStatus.OK,
      );
    }

    if (unit.isCustom) {
      await this.unitModel.findByIdAndDelete(id);
    } else {
      await this.unitModel.findByIdAndUpdate(id, {
        $set: { isSelected: false },
      });
    }

    return;
  }

  async getUnitById(id: string): Promise<any> {
    const unit = await this.unitModel
      .findById(id)
      .populate('regions')
      .populate('createdBy')
      .lean();
    if (!unit) {
      throw new HttpException('unit not found', HttpStatus.OK);
    }

    return unit;
  }

  async updateUnitById(id: string, updateUnitDto: any): Promise<UnitDocument> {
    const unit = await this.unitModel.findById(id).exec();

    if (!unit) {
      throw new HttpException('unit not found', HttpStatus.OK);
    }

    Object.assign(unit, updateUnitDto);

    return await unit.save();
  }
}

import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  CompatibilityMapping,
  CompatibilityMappingDocument,
} from './compatibility-mapping.schema';
import { Model } from 'mongoose';

@Injectable()
export class CompatibilityMappingService {
  constructor(
    @InjectModel(CompatibilityMapping.name)
    private compatibilityModel: Model<CompatibilityMappingDocument>,
  ) {}

  async create(body: any) {
    try {
      const compatibility = await this.compatibilityModel.create(body);

      if (compatibility) {
        for (const connection of compatibility.connections) {
          connection.start += compatibility._id;
          connection.end += compatibility._id;
        }

        const updatedCompatibility =
          await this.compatibilityModel.findOneAndUpdate(
            { _id: compatibility._id },
            { $set: { connections: compatibility.connections } },
            { new: true },
          );
        return updatedCompatibility;
      }
    } catch (error) {}
  }

  async getCompatibilityList(
    page: number,
    limit: number,
    sort: string,
    sortBy: string,
  ): Promise<any> {
    const skip = (page - 1) * limit;
    const filter = {};

    const sortOptions: any = { createdAt: 1 };

    if (sort) {
      sortOptions[sort] = sortBy === 'asc' ? -1 : 1;
    }

    const compatibilityQuery = this.compatibilityModel
      .find(filter)
      .sort(sortOptions)
      .skip(skip)
      .limit(limit);

    const leadsPromise = compatibilityQuery.exec();
    const totalCountPromise = this.compatibilityModel
      .countDocuments(filter)
      .exec();

    const [data, totalCount] = await Promise.all([
      leadsPromise,
      totalCountPromise,
    ]);

    return { data, totalCount };
  }

  async updateCompatibilityById(id: any, body: any) {
    try {
      const compatibility = await this.compatibilityModel.findById(id);

      if (!compatibility) {
        throw new HttpException('Compatibility not found', HttpStatus.OK);
      }
      const updatedCompatibility =
        await this.compatibilityModel.findByIdAndUpdate(id, body, {
          new: true,
          runValidators: true,
        });
      return updatedCompatibility;
    } catch (error) {}
  }

  async deleteCompatibility(id: string): Promise<any> {
    try {
      const compatibility = await this.compatibilityModel.findById(id);

      if (!compatibility) {
        throw new HttpException('Compatibility not found', HttpStatus.OK);
      }

      await this.compatibilityModel.findByIdAndDelete(id);
      return;
    } catch (error) {}
  }
}

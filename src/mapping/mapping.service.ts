import { Injectable } from '@nestjs/common';
import { Mapping, MappingDocument } from './mapping.schema';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

@Injectable()
export class MappingService {
  constructor(
    @InjectModel(Mapping.name)
    private mappingModel: Model<MappingDocument>,
  ) {}

  async create(req: any): Promise<any> {
    try {
      //   let categoryData: any = await this.categoryModel.findOne({
      //     categoryName: createCategoryDto.categoryName,
      //   });

      //   if (categoryData && categoryData.deletedAt !== null) {
      //     // category exists and is soft-deleted, so remove the soft-deleted document
      //     await this.categoryModel.findByIdAndDelete(categoryData._id);
      //     categoryData = null; // Reset categoryData to null
      //   }

      //   createCategoryDto.createdBy = req.user._id;
      const mapping: any = new this.mappingModel(req.body);
      return mapping.save();
    } catch (error) {
      throw error;
    }
  }
}

import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Category, CategoryDocument } from './categories.schema';
import { Model } from 'mongoose';
import { formatDate } from 'src/services/common.services';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectModel(Category.name)
    private categoryModel: Model<CategoryDocument>,
  ) {}

  async create(createCategoryDto: any, req: any): Promise<any> {
    try {
      let categoryData: any = await this.categoryModel.findOne({
        categoryName: createCategoryDto.categoryName,
      });

      if (categoryData && categoryData.deletedAt !== null) {
        // category exists and is soft-deleted, so remove the soft-deleted document
        await this.categoryModel.findByIdAndDelete(categoryData._id);
        categoryData = null; // Reset categoryData to null
      }

      createCategoryDto.createdBy = req.user._id;
      const category: any = new this.categoryModel(createCategoryDto);
      return category.save();
    } catch (error) {
      throw error;
    }
  }

  async getCategories(
    page: number,
    limit: number,
    sort: string,
    search: string,
    sortBy: string,
  ): Promise<any> {
    const skip = (page - 1) * limit;
    const filter = {
      deletedAt: null,
    };

    const sortOptions: any = { categoryName: 1 };

    if (sort) {
      sortOptions[sort] = sortBy === 'asc' ? -1 : 1;
    }

    if (search) {
      filter['categoryName'] = { $regex: search, $options: 'i' };
    }

    const categoriesQuery = this.categoryModel
      .find(filter)
      .sort(sortOptions)
      .populate({
        path: 'subcategory',
        populate: {
          path: 'supportedAttributes',
          model: 'Attribute',
          populate: {
            path: 'supportedUnits',
            model: 'Unit',
          },
        },
      })
      .skip(skip)
      .limit(limit);

    const categoriesPromise = categoriesQuery.exec();
    const totalCountPromise = this.categoryModel.countDocuments(filter).exec();

    const [result, totalCount] = await Promise.all([
      categoriesPromise,
      totalCountPromise,
    ]);

    // Format date strings and generate the image URL for each subcategory
    const data = result.map((categories: any) => {
      const formattedCreatedAt = formatDate(categories.createdAt);
      const formattedUpdatedAt = formatDate(categories.updatedAt);
      return {
        ...categories.toObject(),
        createdAt: formattedCreatedAt,
        updatedAt: formattedUpdatedAt,
      };
    });

    return { data, totalCount };
  }

  async deleteCategory(id: string): Promise<any> {
    const category: any = await this.categoryModel.findById(id);

    if (!category) {
      throw new HttpException('category not found', HttpStatus.OK);
    }

    if (category.deletedAt !== null) {
      throw new HttpException('Category already deleted', HttpStatus.OK);
    }

    const deletedAt = new Date();
    await this.categoryModel.findByIdAndUpdate(id, { deletedAt });
    return;
  }

  async getCategoryById(id: string): Promise<any> {
    const category: any = await this.categoryModel
      .findById(id)
      .populate({
        path: 'subcategory',
        populate: {
          path: 'supportedAttributes',
          model: 'Attribute',
          populate: {
            path: 'supportedUnits',
            model: 'Unit',
          },
        },
      })
      .lean();
    if (!category || (category && category.deletedAt !== null)) {
      throw new HttpException('category not found', HttpStatus.OK);
    }
    return category;
  }

  async updateCategoryById(
    id: string,
    updateCategoryDto: any,
    req: any,
  ): Promise<CategoryDocument> {
    const category: any = await this.categoryModel.findById(id).exec();

    if (!category || (category && category.deletedAt !== null)) {
      throw new HttpException('Category not found', HttpStatus.OK);
    }

    const existingCategory: any = await this.categoryModel.findOne({
      categoryName: updateCategoryDto.categoryName,
      deletedAt: { $ne: null }, // Find soft-deleted categories
    });

    if (existingCategory) {
      // Subcategory exists and is soft-deleted, so remove the soft-deleted document
      await this.categoryModel.findByIdAndDelete(existingCategory._id);
    }

    // If no soft-deleted category with the same name exists, update the existing category
    Object.assign(category, updateCategoryDto);
    category.lastmodifiedby = req.user._id;
    return await category.save();
  }
}

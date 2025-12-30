/* eslint-disable @typescript-eslint/no-var-requires */
import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { subcategory, subcategoryDocument } from './subcategories.schema';
import { Category, CategoryDocument } from '.././categories/categories.schema';
import { Accessory, AccessoryDocument } from '.././accessory/accessory.schema';
import { Model } from 'mongoose';
import { formatDate } from 'src/services/common.services';
import { Quiz, QuizDocument } from 'src/quiz/quiz.schema';
import { Language, LanguageDocument } from 'src/language/language.schema';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { Translate } = require('@google-cloud/translate').v2;
import { Translate as TranslateType } from '@google-cloud/translate/build/src/v2';
import { BlobServiceClient, BlockBlobClient } from '@azure/storage-blob';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class SubcategoriesService {
  private translate: typeof TranslateType;
  azureConnection = process.env.CONNECTION_STRING;
  containerName = process.env.CONTAINER_NAME;
  constructor(
    @InjectModel(subcategory.name)
    private subcategoryModel: Model<subcategoryDocument>,
    @InjectModel(Category.name)
    private readonly categoryModle: Model<CategoryDocument>,
    @InjectModel(Accessory.name)
    private accessoryModel: Model<AccessoryDocument>,
    @InjectModel(Quiz.name) private quizModel: Model<QuizDocument>,
    @InjectModel(Language.name)
    private languageModel: Model<LanguageDocument>,
  ) {
    this.translate = Translate;
  }

  getBlobClient(imageName: string): BlockBlobClient {
    const blobClientService = BlobServiceClient.fromConnectionString(
      this.azureConnection,
    );
    const containerClient = blobClientService.getContainerClient(
      this.containerName,
    );
    const blobClient = containerClient.getBlockBlobClient(imageName);
    return blobClient;
  }

  async create(createsubcategoryDto: any, req: any): Promise<any> {
    try {
      const translate = new Translate({
        key: process.env.GOOGLE_TRANSLATION_KEY,
      });

      let subcategoryData: any = await this.subcategoryModel.findOne({
        subcategoryName: createsubcategoryDto.subcategoryName,
      });

      if (subcategoryData && subcategoryData.deletedAt !== null) {
        // Subcategory exists and is soft-deleted, so remove the soft-deleted document
        await this.subcategoryModel.findByIdAndDelete(subcategoryData._id);
        subcategoryData = null; // Reset subcategoryData to null
      }

      createsubcategoryDto.createdBy = req.user._id;

      const translations = [];

      const allLanguages = await this.languageModel
        .find({ deletedAt: null, isSelected: true })
        .select('languageCode languageName _id')
        .lean();

      // Add all languages from array1 to the translations array
      await Promise.all(
        allLanguages.map(async ({ languageName, languageCode, _id }) => {
          try {
            const [subcategoryNameTranslation, detailsTranslation] =
              await Promise.all([
                translate.translate(
                  createsubcategoryDto.subcategoryName,
                  languageCode,
                ),
                translate.translate(
                  createsubcategoryDto.description,
                  languageCode,
                ),
              ]);
            translations.push({
              languageName: languageName,
              value: [
                {
                  subcategoryName: subcategoryNameTranslation[0],
                },
                {
                  description: detailsTranslation[0],
                },
              ],
              languageId: _id,
            });
          } catch (error) {
            console.error(
              `Translation error for ${languageName}: ${error.message}`,
            );
          }
        }),
      );

      createsubcategoryDto.translations = translations;
      const subcategory: any = new this.subcategoryModel(createsubcategoryDto);
      return subcategory.save();
    } catch (error) {
      throw error;
    }
  }

  async getsubcategories(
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

    const sortOptions: any = { subcategoryName: 1 };

    if (sort) {
      sortOptions[sort] = sortBy === 'asc' ? -1 : 1;
    }

    if (search) {
      filter['subcategoryName'] = { $regex: search, $options: 'i' };
    }

    const subcategoriesQuery = this.subcategoryModel
      .find(filter)
      .sort(sortOptions)
      .populate({
        path: 'supportedAttributes',
        populate: {
          path: 'supportedUnits',
          model: 'Unit',
        },
      })
      .skip(skip)
      .limit(limit);

    const subcategoriesPromise = subcategoriesQuery.exec();
    const totalCountPromise = this.subcategoryModel
      .countDocuments(filter)
      .exec();

    const [subcategories, totalCount] = await Promise.all([
      subcategoriesPromise,
      totalCountPromise,
    ]);

    // Format date strings and generate the image URL for each subcategory
    const data = subcategories.map((subcategory: any) => {
      const formattedCreatedAt = formatDate(subcategory.createdAt);
      const formattedUpdatedAt = formatDate(subcategory.updatedAt);
      return {
        ...subcategory.toObject(),
        subcategoryImageURL: subcategory.subcategoryImage,
        createdAt: formattedCreatedAt,
        updatedAt: formattedUpdatedAt,
      };
    });

    return { data, totalCount };
  }

  async deletesubcategory(id: string): Promise<any> {
    const subcategory: any = await this.subcategoryModel.findById(id);

    if (!subcategory) {
      throw new HttpException('subcategory not found', HttpStatus.OK);
    }

    if (subcategory.deletedAt !== null) {
      throw new HttpException('subcategory already deleted', HttpStatus.OK);
    }

    const accessoryExists = await this.accessoryModel.exists({
      subcategory: id,
      deletedAt: null,
    });
    if (accessoryExists) {
      throw new HttpException(
        'Subcategory is used in accessories and cannot be deleted',
        HttpStatus.OK,
      );
    }

    const deletedAt = new Date();
    await this.subcategoryModel.findByIdAndUpdate(id, { deletedAt });

    // Remove the subcategory ID from all category documents
    await this.categoryModle.updateMany(
      { subcategory: id },
      { $pull: { subcategory: id } },
    );

    return;
  }

  async getsubcategoryById(id: string): Promise<any> {
    const subcategory: any = await this.subcategoryModel
      .findById(id)
      .populate({
        path: 'supportedAttributes',
        populate: {
          path: 'supportedUnits',
          model: 'Unit',
        },
      })
      .lean();
    if (!subcategory || (subcategory && subcategory.deletedAt !== null)) {
      throw new HttpException('subcategory not found', HttpStatus.OK);
    }
    const data = {
      ...subcategory,
      subcategoryImageURL: subcategory.subcategoryImage,
    };

    return data;
  }

  async updatesubcategoryById(
    id: string,
    updatesubcategoryDto: any,
    req: any,
  ): Promise<subcategoryDocument> {
    const translate = new Translate({
      key: process.env.GOOGLE_TRANSLATION_KEY,
    });
    const mongoose = require('mongoose');
    const ObjectId = mongoose.Types.ObjectId;
    const subcategory: any = await this.subcategoryModel.findById(id).exec();

  
    if (!subcategory || (subcategory && subcategory.deletedAt !== null)) {
      throw new HttpException('Subcategory not found', HttpStatus.OK);
    }

    const existingSubcategory: any = await this.subcategoryModel.findOne({
      subcategoryName: updatesubcategoryDto.subcategoryName,
      deletedAt: { $ne: null }, // Find soft-deleted subcategories
    });

    if (existingSubcategory) {
      // Subcategory exists and is soft-deleted, so remove the soft-deleted document
      await this.subcategoryModel.findByIdAndDelete(existingSubcategory._id);
    }

    const translations = [];

    const allLanguages = await this.languageModel
      .find({ deletedAt: null, isSelected: true })
      .select('languageCode languageName _id')
      .lean();

    // Add all languages from array1 to the translations array
    await Promise.all(
      allLanguages.map(async ({ languageName, languageCode, _id }) => {
        try {
          const [subcategoryNameTranslation, detailsTranslation] =
            await Promise.all([
              translate.translate(
                updatesubcategoryDto.subcategoryName,
                languageCode,
              ),
              translate.translate(
                updatesubcategoryDto.description,
                languageCode,
              ),
            ]);
          translations.push({
            languageName: languageName,
            value: [
              {
                subcategoryName: subcategoryNameTranslation[0],
              },
              {
                description: detailsTranslation[0],
              },
            ],
            languageId: _id,
          });
        } catch (error) {
          console.error(
            `Translation error for ${languageName}: ${error.message}`,
          );
        }
      }),
    );
    updatesubcategoryDto.translations = translations;

    // If no soft-deleted subcategory with the same name exists, update the existing subcategory
    Object.assign(subcategory, updatesubcategoryDto);
    subcategory.lastmodifiedby = req.user._id;
    await subcategory.save();
    subcategory.subcategoryImageURL = subcategory.subcategoryImage;

    const subcategoryIdToUpdate = subcategory._id.toString(); // Replace with the actual subcategory _id

    await this.quizModel.updateMany(
      {
        $or: [
          { 'subcategory._id': subcategoryIdToUpdate },
          { 'subcategory._id': new ObjectId(subcategoryIdToUpdate) },
        ],
      },
      { $set: { subcategory: subcategory } },
    );

    return subcategory;
  }

  generateRandomString(length) {
    const characters =
      'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += characters.charAt(
        Math.floor(Math.random() * characters.length),
      );
    }
    return result;
  }

  async subcategoryImageUpload(id: string, file: any) {
    const bufferData = fs.readFileSync(file.path);
    const originalName = file.originalname.replace(/\s/g, '');
    const ext = path.extname(originalName);
    const baseName = path.basename(originalName, ext);

    // Generate a 4-character random string
    const randomString = this.generateRandomString(4);

    // Create a new filename with the random string appended
    const newFileName = `${baseName}_${randomString}${ext}`;

    const blobClient = this.getBlobClient(newFileName);
    // Upload file to Azure Blob Storage
    const uploadPromise = blobClient
      .uploadData(bufferData)
      .then(() => blobClient.url);

    // Wait for the upload to complete and get the blobClient.url
    const uploadedUrl = await uploadPromise;

    if (id !== undefined) {
      await this.subcategoryModel.findByIdAndUpdate(id, {
        $set: { subcategoryImage: uploadedUrl },
      });
    }
    return {
      subcategoryImage: uploadedUrl,
      subcategoryImageURL: uploadedUrl,
    };
  }

  getBlobNameFromUrl(blobUrl: string) {
    const urlParts = blobUrl.split('/')[4];
    return urlParts;
  }

  async deleteImage(id: string) {
    const subcategoryDataForImage: any = await this.subcategoryModel
      .findById(id)
      .select('subcategoryImage')
      .lean();

    if (
      !subcategoryDataForImage ||
      (subcategoryDataForImage && subcategoryDataForImage.deletedAt === null)
    ) {
      throw new HttpException('Subcategory not found', HttpStatus.OK);
    }

    const imageId = subcategoryDataForImage.subcategoryImage;
    const blobName = this.getBlobNameFromUrl(imageId);
    const blockBlobClient = this.getBlobClient(blobName);
    await blockBlobClient.delete();
    const subcategoryData: any = await this.subcategoryModel
      .findByIdAndUpdate(
        id,
        {
          $set: { subcategoryImage: null },
        },
        { new: true },
      )
      .select('subcategoryImage')
      .lean();

    delete subcategoryData._id;
    delete subcategoryData.createdAt;
    delete subcategoryData.updatedAt;

    return subcategoryData;
  }

  async deleteImagesWhenAdd(imageId: string) {
    const blobName = this.getBlobNameFromUrl(imageId);
    const blockBlobClient = this.getBlobClient(blobName);
    try {
      await blockBlobClient.delete();
    } catch (error) {
      console.error(`Error deleting blob "${blobName}": ${error.message}`);
      throw error;
    }
    return;
  }
}

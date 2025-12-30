import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Attribute, AttributeDocument } from './attributes.schema';
import {
  subcategory,
  subcategoryDocument,
} from 'src/subcategories/subcategories.schema';
import { Model } from 'mongoose';
import { Language, LanguageDocument } from 'src/language/language.schema';
import { Translate as TranslateType } from '@google-cloud/translate/build/src/v2';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { Translate } = require('@google-cloud/translate').v2;

@Injectable()
export class AttributesService {
  private translate: typeof TranslateType;
  constructor(
    @InjectModel(Attribute.name)
    private attributeModel: Model<AttributeDocument>,
    @InjectModel(subcategory.name)
    private subcategoryModel: Model<subcategoryDocument>,
    @InjectModel(Language.name)
    private languageModel: Model<LanguageDocument>,
  ) {
    this.translate = Translate;
  }

  async create(createAttributeDto: any): Promise<any> {
    try {
      const translate = new Translate({
        key: process.env.GOOGLE_TRANSLATION_KEY,
      });

      const translations = [];

      const allLanguages = await this.languageModel
        .find({ deletedAt: null, isSelected: true })
        .select('languageCode languageName _id')
        .lean();

      await Promise.all(
        allLanguages.map(async ({ languageName, languageCode, _id }) => {
          try {
            const result = await translate.translate(
              createAttributeDto.attributeName,
              languageCode,
            );
            translations.push({
              languageName: languageName,
              value: result[0],
              languageId: _id,
            });
          } catch (error) {
            console.error(
              `Translation error for ${languageName}: ${error.message}`,
            );
          }
        }),
      );

      createAttributeDto.translations = translations;

      const attribute: any = new this.attributeModel(createAttributeDto);
      return attribute.save();
    } catch (error) {
      throw error;
    }
  }

  async getAttributes(
    page: number,
    limit: number,
    sort: string,
    search: string,
    unit: string[],
    sortBy: string,
    status: string,
  ): Promise<any> {
    const skip = (page - 1) * limit;
    const filter = {};

    const sortOptions: any = { attributeName: 1 };

    if (sort) {
      sortOptions[sort] = sortBy === 'asc' ? -1 : 1;
    }

    if (search) {
      filter['attributeName'] = { $regex: search, $options: 'i' };
    }

    if (status) {
      filter['status'] = { $eq: status };
    }

    if (unit && unit.length > 0) {
      filter['supportedUnits'] = { $in: unit };
    }

    const attributesQuery = this.attributeModel
      .find(filter)
      .sort(sortOptions)
      .populate('supportedUnits')
      .skip(skip)
      .limit(limit);

    const attribuesPromise = attributesQuery.exec();
    const totalCountPromise = this.attributeModel.countDocuments(filter).exec();

    const [data, totalCount] = await Promise.all([
      attribuesPromise,
      totalCountPromise,
    ]);

    return { data, totalCount };
  }

  async deleteAttribute(id: string): Promise<any> {
    const attribute = await this.attributeModel.findById(id);

    if (!attribute) {
      throw new HttpException('attribute not found', HttpStatus.OK);
    }

    const attributeExists = await this.subcategoryModel.exists({
      supportedAttributes: { $elemMatch: { $eq: id } },
      deletedAt: null,
    });
    if (attributeExists) {
      throw new HttpException(
        'Attribute is used in subcategoty and cannot be deleted',
        HttpStatus.OK,
      );
    }

    await this.attributeModel.findByIdAndDelete(id);
    return;
  }

  async getAttributeById(id: string): Promise<any> {
    const attribute = await this.attributeModel
      .findById(id)
      .populate('supportedUnits')
      .lean();
    if (!attribute) {
      throw new HttpException('attribute not found', HttpStatus.OK);
    }

    return attribute;
  }

  async updateAttributeById(
    id: string,
    updateAttributeDto: any,
  ): Promise<AttributeDocument> {
    const attribute = await this.attributeModel.findById(id).exec();

    if (!attribute) {
      throw new HttpException('attribute not found', HttpStatus.OK);
    }

    const translate = new Translate({
      key: process.env.GOOGLE_TRANSLATION_KEY,
    });

    const translations = [];

    const allLanguages = await this.languageModel
      .find({ deletedAt: null, isSelected: true })
      .select('languageCode languageName _id')
      .lean();

    await Promise.all(
      allLanguages.map(async ({ languageName, languageCode, _id }) => {
        try {
          const result = await translate.translate(
            updateAttributeDto.attributeName,
            languageCode,
          );
          translations.push({
            languageName: languageName,
            value: result[0],
            languageId: _id,
          });
        } catch (error) {
          console.error(
            `Translation error for ${languageName}: ${error.message}`,
          );
        }
      }),
    );
    updateAttributeDto.translations = translations;

    Object.assign(attribute, updateAttributeDto);

    return await attribute.save();
  }
}

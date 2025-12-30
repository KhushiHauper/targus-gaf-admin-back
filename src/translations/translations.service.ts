import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Translation, TranslationDocument } from './translations.schema';
import { Language, LanguageDocument } from 'src/language/language.schema';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { Translate } = require('@google-cloud/translate').v2;
import { Translate as TranslateType } from '@google-cloud/translate/build/src/v2';

@Injectable()
export class TranslationsService {
  private translate: typeof TranslateType;
  constructor(
    @InjectModel(Translation.name)
    private translationModel: Model<TranslationDocument>,
    @InjectModel(Language.name)
    private languageModel: Model<LanguageDocument>,
  ) {
    this.translate = Translate;
  }

  async createTranslation(
    labelText: string,
    description: string,
    translations: any,
  ): Promise<any> {
    const allLanguages = await this.languageModel
      .find({ deletedAt: null, isSelected: true })
      .select('languageCode languageName _id')
      .lean();

    const filteredTranslationArray = translations.filter((item: any) => {
      const found = allLanguages.find(
        (lang) => lang._id.toString() === item.languageId.toString(),
      );
      return found;
    });

    const createdTranslation = new this.translationModel({
      labelText,
      description,
      translations: filteredTranslationArray,
    });

    await createdTranslation.save();
    return;
  }

  async getTranslationById(id: string): Promise<any> {
    const translationFromDb = await this.translationModel.findById(id).lean();
    if (!translationFromDb) {
      throw new HttpException('Translation not found', HttpStatus.OK);
    }
    return translationFromDb;
  }

  async getTranslationByGoogleAPI(
    labelText: string,
    allLanguages: any,
  ): Promise<any> {
    const translations = [];

    const translate = new Translate({
      key: process.env.GOOGLE_TRANSLATION_KEY,
    });

    if (allLanguages.length === 0) {
      allLanguages = await this.languageModel
        .find({ deletedAt: null, isSelected: true })
        .select('languageCode languageName _id')
        .lean();
    }
    // Add all languages from array1 to the translations array
    await Promise.all(
      allLanguages.map(async ({ languageName, languageCode, _id }) => {
        const [translation] = await translate.translate(
          labelText,
          languageCode,
        );
        translations.push({
          languageName,
          languageCode,
          value: translation,
          languageId: _id,
        });
      }),
    );

    translations.sort((a, b) => a.languageName.localeCompare(b.languageName));

    return translations;
  }

  async deleteTranslationById(id: string): Promise<TranslationDocument> {
    const translation = await this.translationModel.findById(id).lean();
    if (!translation) {
      throw new HttpException('Translation not found', HttpStatus.OK);
    }
    await this.translationModel.findByIdAndRemove(id).lean();
    return;
  }

  async updateTranslationById(
    id: string,
    updateTranslationDto: any,
  ): Promise<TranslationDocument> {
    const translation = await this.translationModel.findById(id).lean();

    if (!translation) {
      throw new HttpException('Translation not found', HttpStatus.OK);
    }

    const allLanguages = await this.languageModel
      .find({ deletedAt: null, isSelected: true })
      .select('languageCode languageName _id')
      .lean();

    const filteredTranslationArray = updateTranslationDto.translations.filter(
      (item: any) => {
        const found = allLanguages.find(
          (lang) => lang._id.toString() === item.languageId.toString(),
        );
        return found;
      },
    );

    updateTranslationDto.translations = filteredTranslationArray;

    return await this.translationModel.findByIdAndUpdate(
      id,
      updateTranslationDto,
      {
        new: true,
      },
    );
  }

  async getTranslations(
    page: number,
    limit: number,
    sort: string,
    labelText: string,
    sortBy: string,
  ): Promise<any> {
    const skip = (page - 1) * limit;
    const filter = {};

    const sortOptions = {};
    sortOptions[sort] = sortBy === 'asc' ? -1 : 1;

    if (labelText) {
      filter['labelText'] = { $regex: labelText, $options: 'i' };
    }

    const translationQuery = this.translationModel
      .find(filter)
      .sort(sortOptions)
      .skip(skip)
      .limit(limit);

    const tranlationPromise = translationQuery.exec();
    const totalCountPromise = this.translationModel
      .countDocuments(filter)
      .exec();

    const [data, totalCount] = await Promise.all([
      tranlationPromise,
      totalCountPromise,
    ]);

    return { data, totalCount };
  }
}

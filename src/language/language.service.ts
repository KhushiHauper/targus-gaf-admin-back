import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Language, LanguageDocument } from '../language/language.schema';
import {
  Translation,
  TranslationDocument,
} from 'src/translations/translations.schema';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { Translate } = require('@google-cloud/translate').v2;
import { Translate as TranslateType } from '@google-cloud/translate/build/src/v2';
import {
  subcategory,
  subcategoryDocument,
} from 'src/subcategories/subcategories.schema';
import { Accessory, AccessoryDocument } from 'src/accessory/accessory.schema';
import { Product, ProductDocument } from 'src/products/products.schema';
import { Quiz, QuizDocument } from 'src/quiz/quiz.schema';
import { Attribute, AttributeDocument } from 'src/attributes/attributes.schema';
import { Region, RegionDocument } from 'src/regions/regions.schema';

@Injectable()
export class LanguageService {
  private translate: typeof TranslateType;
  constructor(
    @InjectModel(Language.name)
    private readonly languageModel: Model<LanguageDocument>,
    @InjectModel('seederLanguage')
    private readonly seederlanguageModel: Model<LanguageDocument>,
    @InjectModel(Translation.name)
    private translationModel: Model<TranslationDocument>,
    @InjectModel(subcategory.name)
    private subcategoryModel: Model<subcategoryDocument>,
    @InjectModel(Accessory.name)
    private accessoryModel: Model<AccessoryDocument>,
    @InjectModel(Product.name)
    private productModel: Model<ProductDocument>,
    @InjectModel(Quiz.name) private quizModel: Model<QuizDocument>,
    @InjectModel(Attribute.name)
    private attributeModel: Model<AttributeDocument>,
    @InjectModel(Region.name)
    private regionModel: Model<RegionDocument>,
  ) {
    this.translate = Translate;
  }

  async getLanguages(
    page: number,
    limit: number,
    sort: string,
    search: string,
    status: string,
    sortBy: string,
  ): Promise<any> {
    const skip = (page - 1) * limit;
    const filter = {
      deletedAt: null,
      isSelected: true,
    };

    const sortOptions: any = { isSelected: -1 };

    if (sort) {
      sortOptions[sort] = sortBy === 'asc' ? -1 : 1;
    }

    if (search) {
      filter['languageName'] = { $regex: search, $options: 'i' };
    }

    if (status) {
      filter['status'] = { $eq: status };
    }
    const languagesQuery = this.languageModel
      .find(filter)
      .sort(sortOptions)
      .skip(skip)
      .limit(limit);

    const languagesPromise = languagesQuery.exec();
    const totalCountPromise = this.languageModel.countDocuments(filter).exec();

    const [data, totalCount] = await Promise.all([
      languagesPromise,
      totalCountPromise,
    ]);

    return { data, totalCount };
  }

  async getLanguagesFromGoogle(search: string): Promise<any> {
    const filter = {};

    if (search) {
      filter['languageName'] = { $regex: search, $options: 'i' };
    }
    const lang = await this.languageModel
      .find(filter, { _id: 0, id: '$_id' })
      .select('languageName languageCode languageNativeName isSelected')
      .sort({ isSelected: -1 })
      .lean();

    return lang;
  }

  // async createLanguage(req: any): Promise<any> {
  //   const languageArray = req.body;
  //   const languageIds = req.body.map((language) => language.languageId);
  //   const translate = new Translate({
  //     key: process.env.GOOGLE_TRANSLATION_KEY,
  //   });

  //   await this.languageModel.updateMany(
  //     { _id: { $in: languageIds } },
  //     { $set: { isSelected: true } },
  //   );
  //   await this.languageModel.updateMany(
  //     { _id: { $nin: languageIds } },
  //     { $set: { isSelected: false } },
  //   );

  //   await this.translationModel.updateMany(
  //     {},
  //     {
  //       $pull: { translations: { languageId: { $nin: languageIds } } },
  //     },
  //   );

  //   const subcategoryDocuments: any = await this.subcategoryModel
  //     .find({
  //       deletedAt: null,
  //     })
  //     .lean();

  //   for (const subcategoryDocument of subcategoryDocuments) {
  //     // Extract subcategory name and description
  //     const { subcategoryName, description } = subcategoryDocument;

  //     const translations = [];

  //     for (const language of languageArray) {
  //       const [subcategoryNameTranslation, detailsTranslation] =
  //         await Promise.all([
  //           translate.translate(subcategoryName, language.languageCode),
  //           translate.translate(description, language.languageCode),
  //         ]);
  //       translations.push({
  //         languageName: language.languageName,
  //         value: [
  //           {
  //             subcategoryName: subcategoryNameTranslation[0],
  //           },
  //           {
  //             description: detailsTranslation[0],
  //           },
  //         ],
  //         languageId: language.languageId,
  //       });
  //     }
  //     await this.subcategoryModel.findByIdAndUpdate(subcategoryDocument._id, {
  //       $set: { translations: translations },
  //     });
  //   }

  //   const accessoryDocuments: any = await this.accessoryModel
  //     .find({
  //       deletedAt: null,
  //     })
  //     .lean();

  //   for (const accessoryDocument of accessoryDocuments) {
  //     // Extract subcategory name and description
  //     const { accessoryName, description } = accessoryDocument;

  //     const translations = [];

  //     for (const language of languageArray) {
  //       const [accessoryNameTranslation, detailsTranslation] =
  //         await Promise.all([
  //           translate.translate(accessoryName, language.languageCode),
  //           translate.translate(description, language.languageCode),
  //         ]);
  //       translations.push({
  //         languageName: language.languageName,
  //         value: [
  //           {
  //             accessoryName: accessoryNameTranslation[0],
  //           },
  //           {
  //             description: detailsTranslation[0],
  //           },
  //         ],
  //         languageId: language.languageId,
  //       });
  //     }
  //     await this.accessoryModel.findByIdAndUpdate(accessoryDocument._id, {
  //       $set: { translations: translations },
  //     });
  //   }

  //   const productDocuments: any = await this.productModel
  //     .find({
  //       deletedAt: null,
  //     })
  //     .lean();

  //   for (const productDocument of productDocuments) {
  //     // Extract subcategory name and description
  //     const { productName, description } = productDocument;

  //     const translations = [];

  //     for (const language of languageArray) {
  //       const [productNameTranslation, descriptionTranslation] =
  //         await Promise.all([
  //           translate.translate(productName, language.languageCode),
  //           translate.translate(description, language.languageCode),
  //         ]);
  //       translations.push({
  //         languageName: language.languageName,
  //         value: [
  //           {
  //             accessoryName: productNameTranslation[0],
  //           },
  //           {
  //             description: descriptionTranslation[0],
  //           },
  //         ],
  //         languageId: language.languageId,
  //       });
  //     }
  //     await this.productModel.findByIdAndUpdate(productDocument._id, {
  //       $set: { translations: translations },
  //     });
  //   }

  //   const attributeDocuments: any = await this.attributeModel
  //     .find({
  //       status: 'active',
  //     })
  //     .lean();

  //   for (const attributeDocument of attributeDocuments) {
  //     // Extract subcategory name and description
  //     const { attributeName } = attributeDocument;

  //     const translations = [];

  //     for (const language of languageArray) {
  //       const attributeNameTranslation = await translate.translate(
  //         attributeName,
  //         language.languageCode,
  //       );
  //       translations.push({
  //         languageName: language.languageName,
  //         value: attributeNameTranslation[0],
  //         languageId: language.languageId,
  //       });
  //     }
  //     await this.attributeModel.findByIdAndUpdate(attributeDocument._id, {
  //       $set: { translations: translations },
  //     });
  //   }

  //   // const quizDocuments: any = await this.quizModel
  //   //   .find({
  //   //     deletedAt: null,
  //   //   })
  //   //   .lean();

  //   await Promise.all(
  //     req.body.map(async (langObj: any) => {
  //       await this.translationModel.updateMany(
  //         { 'translations.languageId': { $ne: langObj.languageId } },
  //         { $push: { translations: langObj } },
  //         { new: true },
  //       );
  //     }),
  //   );

  //   const resultData = await this.translationModel
  //     .find({
  //       'translations.value': null,
  //     })
  //     .lean();

  //   for (const translationObj of resultData) {
  //     for (let i = 0; i < translationObj.translations.length; i++) {
  //       const translationsObj: any = translationObj.translations[i];

  //       if (translationsObj.value === null) {
  //         const [translation] = await translate.translate(
  //           translationObj.labelText,
  //           translationsObj.languageCode,
  //         );

  //         // Update operation
  //         const updateOperation = {
  //           $set: {
  //             [`translations.${i}.value`]: translation,
  //           },
  //         };

  //         // Executing the update query
  //         await this.translationModel.findOneAndUpdate(
  //           { _id: translationObj._id },
  //           updateOperation,
  //         );
  //       }
  //     }
  //   }

  //   return;
  // }

  async createLanguage(req: any): Promise<any> {
    const languageArray = req.body;
    const languageIds = req.body.map((language) => language.languageId);

    await this.languageModel.updateMany(
      { _id: { $in: languageIds } },
      { $set: { isSelected: true } },
    );
    await this.languageModel.updateMany(
      { _id: { $nin: languageIds } },
      { $set: { isSelected: false } },
    );

    await this.languageModel.updateMany(
      { _id: { $nin: languageIds } },
      { $set: { isSelected: false } },
    );
    await this.regionModel.updateMany(
      {},
      {
        $pull: { language: { $nin: languageIds } },
      },
    );

    // Execute initial database update
    await this.translationModel.updateMany(
      {},
      {
        $pull: { translations: { languageId: { $nin: languageIds } } },
      },
    );

    // Trigger background processing
    setImmediate(() => {
      this.processTranslations(languageArray);
    });

    return { message: 'Processing languages, please wait...' };
  }

  async processTranslations(languageArray: any[]): Promise<void> {
    const translate = new Translate({
      key: process.env.GOOGLE_TRANSLATION_KEY,
    });

    const subcategoryDocuments: any[] = await this.subcategoryModel
      .find({ deletedAt: null })
      .lean();

    for (const subcategoryDocument of subcategoryDocuments) {
      const { subcategoryName, description } = subcategoryDocument;
      const translations = await Promise.all(
        languageArray.map(async (language) => {
          // Check if language already exists in translations
          const existingTranslation = subcategoryDocument.translations.find(
            (trans) => trans.languageId === language.languageId,
          );
          if (existingTranslation) {
            // If translation for this language already exists, return it directly
            return existingTranslation;
          } else {
            // Translate and add new translation
            const [subcategoryNameTranslation, descriptionTranslation] =
              await Promise.all([
                translate.translate(subcategoryName, language.languageCode),
                translate.translate(description, language.languageCode),
              ]);
            return {
              languageName: language.languageName,
              value: [
                { subcategoryName: subcategoryNameTranslation[0] },
                { description: descriptionTranslation[0] },
              ],
              languageId: language.languageId,
            };
          }
        }),
      );
      await this.subcategoryModel.findByIdAndUpdate(subcategoryDocument._id, {
        $set: { translations },
      });
    }

    const accessoryDocuments: AccessoryDocument[] = await this.accessoryModel
      .find({ deletedAt: null })
      .lean();

    for (const accessoryDocument of accessoryDocuments) {
      const { accessoryName, description } = accessoryDocument;
      const translations = await Promise.all(
        languageArray.map(async (language) => {
          // Check if language already exists in translations
          const existingTranslation = accessoryDocument.translations.find(
            (trans: any) => trans.languageId.toString() === language.languageId,
          );
          if (existingTranslation) {
            // If translation for this language already exists, return it directly
            return existingTranslation;
          } else {
            // Translate and add new translation
            const [accessoryNameTranslation, descriptionTranslation] =
              await Promise.all([
                translate.translate(accessoryName, language.languageCode),
                translate.translate(description, language.languageCode),
              ]);
            return {
              languageName: language.languageName,
              value: [
                { accessoryName: accessoryNameTranslation[0] },
                { description: descriptionTranslation[0] },
              ],
              languageId: language.languageId,
            };
          }
        }),
      );
      await this.accessoryModel.findByIdAndUpdate(accessoryDocument._id, {
        $set: { translations },
      });
    }

    // const productDocuments: ProductDocument[] = await this.productModel
    //   .find({ deletedAt: null })
    //   .lean();

    // for (const productDocument of productDocuments) {
    //   const { productName, description } = productDocument;
    //   const translations = await Promise.all(
    //     languageArray.map(async (language) => {
    //       // Check if language already exists in translations
    //       const existingTranslation = productDocument.translations.find(
    //         (trans: any) => trans.languageId === language.languageId,
    //       );
    //       if (existingTranslation) {
    //         // If translation for this language already exists, return it directly
    //         return existingTranslation;
    //       } else {
    //         // Translate and add new translation
    //         const [productNameTranslation, descriptionTranslation] =
    //           await Promise.all([
    //             translate.translate(productName, language.languageCode),
    //             translate.translate(description, language.languageCode),
    //           ]);
    //         return {
    //           languageName: language.languageName,
    //           value: [
    //             { productName: productNameTranslation[0] },
    //             { description: descriptionTranslation[0] },
    //           ],
    //           languageId: language.languageId,
    //         };
    //       }
    //     }),
    //   );
    //   await this.productModel.findByIdAndUpdate(productDocument._id, {
    //     $set: { translations },
    //   });
    // }

    const attributeDocuments: AttributeDocument[] = await this.attributeModel
      .find({ status: 'active' })
      .lean();

    for (const attributeDocument of attributeDocuments) {
      const { attributeName } = attributeDocument;
      const translations = await Promise.all(
        languageArray.map(async (language) => {
          // Check if language already exists in translations
          const existingTranslation = attributeDocument.translations.find(
            (trans: any) => trans.languageId === language.languageId,
          );
          if (existingTranslation) {
            // If translation for this language already exists, return it directly
            return existingTranslation;
          } else {
            // Translate and add new translation
            const [attributeNameTranslation] = await translate.translate(
              attributeName,
              language.languageCode,
            );
            return {
              languageName: language.languageName,
              value: attributeNameTranslation,
              languageId: language.languageId,
            };
          }
        }),
      );
      await this.attributeModel.findByIdAndUpdate(attributeDocument._id, {
        $set: { translations },
      });
    }

    await Promise.all(
      languageArray.map(async (langObj) => {
        await this.translationModel.updateMany(
          { 'translations.languageId': { $ne: langObj.languageId } },
          { $push: { translations: langObj } },
          { new: true },
        );
      }),
    );

    const resultData = await this.translationModel
      .find({ 'translations.value': null })
      .lean();

    for (const translationObj of resultData) {
      for (let i = 0; i < translationObj.translations.length; i++) {
        const translationsObj = translationObj.translations[i];
        if (translationsObj.value === null) {
          const [translation] = await translate.translate(
            translationObj.labelText,
            translationsObj.languageCode,
          );
          const updateOperation = {
            $set: { [`translations.${i}.value`]: translation },
          };
          await this.translationModel.findOneAndUpdate(
            { _id: translationObj._id },
            updateOperation,
          );
        }
      }
    }
  }

  async deleteLanguage(id: string): Promise<any> {
    const lang = await this.languageModel.findById(id);

    if (!lang) {
      throw new HttpException('Language not found', HttpStatus.OK);
    }

    if (lang.deletedAt !== null) {
      throw new HttpException('Language already deleted', HttpStatus.OK);
    }

    const deletedAt = new Date();
    await this.languageModel.findByIdAndUpdate(id, { deletedAt });
    return;
  }

  async updateLanguage(req: any): Promise<any> {
    await this.languageModel.deleteMany();

    const languageNames = req.body.map((lang: any) => lang.languageName);

    await this.translationModel.updateMany(
      {},
      { $pull: { translations: { languageName: { $nin: languageNames } } } },
    );
    req.body.map(async (languageData: any) => {
      const language = new this.languageModel(languageData);
      return language.save();
    });
  }

  async updateLanguageStatus(id: string, status: string): Promise<Language> {
    const lang = await this.languageModel.findById(id);

    if (!lang) {
      throw new HttpException('Language not found', HttpStatus.OK);
    }

    if (lang.deletedAt !== null) {
      throw new HttpException('Language already deleted', HttpStatus.OK);
    }

    const language = await this.languageModel.findByIdAndUpdate(
      id,
      { status },
      { new: true },
    );

    return language;
  }
}

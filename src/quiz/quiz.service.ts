import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { Quiz, QuizDocument } from 'src/quiz/quiz.schema';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as mongoose from 'mongoose';
import { formatDate } from 'src/services/common.services';
import { Language, LanguageDocument } from 'src/language/language.schema';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { Translate } = require('@google-cloud/translate').v2;
import { Translate as TranslateType } from '@google-cloud/translate/build/src/v2';
import { BlobServiceClient, BlockBlobClient } from '@azure/storage-blob';
import * as fs from 'fs';
import * as path from 'path';
import { Types } from 'mongoose';

@Injectable()
export class QuizService {
  private translate: typeof TranslateType;
  azureConnection = process.env.CONNECTION_STRING;
  containerName = process.env.CONTAINER_NAME;
  constructor(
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

  async create(req: any): Promise<QuizDocument> {
    const translate = new Translate({
      key: process.env.GOOGLE_TRANSLATION_KEY,
    });

    const existingQuiz = await this.quizModel.findOne({
      'subcategory.subcategoryName': req.body.subcategory.subcategoryName,
      region: new mongoose.Types.ObjectId(req.body.region),
      deletedAt: null,
    });

    if (existingQuiz) {
      throw new Error(
        'Quiz with the same subcategory name and region already exists.',
      );
    }

    const allLanguages = await this.languageModel
      .find({ deletedAt: null, isSelected: true })
      .select('languageCode languageName _id')
      .lean();

    async function translateOptions(options) {
      const translatedOptions = [];
      for (const option of options) {
        const translations = await Promise.all(
          allLanguages.map(async ({ languageName, languageCode, _id }) => {
            try {
              const result = await translate.translate(
                option.value,
                languageCode,
              );
              const resultField = option.isTitle ? 'title' : 'value';

              return {
                languageName: languageName,
                languageId: _id,
                [resultField]: result[0],
              };
            } catch (error) {
              console.error(
                `Translation failed for ${option.value} in ${languageCode}:`,
                error,
              );
              return {
                languageName: languageName,
                languageId: _id,
                [option.isTitle ? 'title' : 'value']: option.value,
              };
            }
          }),
        );
        translatedOptions.push({
          ...option,
          translations,
        });
      }
      return translatedOptions;
    }

    // Function to translate the question array
    async function translateQuestionArray(questionArray) {
      const translatedQuestions = [];

      for (const q of questionArray) {
        const translatedTitle = await translateOptions([
          { value: q.title, isTitle: true },
        ]);
        const translatedOptions = await translateOptions(q.options);
        translatedQuestions.push({
          ...q,
          title: translatedTitle[0].value,
          translations: translatedTitle[0].translations,
          options: translatedOptions,
        });
      }

      return translatedQuestions;
    }

    const resultData: any = await translateQuestionArray(req.body.questions);
  //  console.log(req.body);
    if(!req.body.region){
      req.body.region = req.body.regions[0].id;
    }
    // console.log("req.body.region", req.body.region);
    const newQuiz = await this.quizModel.create({
      subcategory: req.body.subcategory,
      questions: resultData,
      createdBy: req.user._id,
      region: new mongoose.Types.ObjectId(req.body.region),
    });

    return newQuiz;
  }

  async get(
    page: number,
    limit: number,
    sort: string,
    search: string,
    sortBy: string,
    regionId: any,
  ): Promise<any> {
    const skip = (page - 1) * limit;
    const filter: any = {
      deletedAt: null,
    };

    if (regionId) {
      if (Array.isArray(regionId)) {
        regionId = regionId.map((id) => new mongoose.Types.ObjectId(id));
      } else {
        regionId = [new mongoose.Types.ObjectId(regionId)];
      }
      //filter.region = new mongoose.Types.ObjectId(regionId[0]);
      filter.region = { $in: regionId};
    }

    const sortOptions: any = { createdAt: 1 };

    if (sort) {
      sortOptions[sort] = sortBy === 'asc' ? -1 : 1;
    }

    if (search) {
      filter['subcategory.subcategoryName'] = { $regex: search, $options: 'i' };
    }

    // Get existing quiz clones information
    const existingQuizClones = await this.quizModel
      .find({ deletedAt: null })
      .populate('region')
      .lean();

    // console.log("All Quiz Clones:", JSON.stringify(existingQuizClones, null, 2));

    const quizClonesInfo = existingQuizClones.reduce((acc, quiz: any) => {
      const subcategoryName = quiz.subcategory.subcategoryName;
      if (!acc[subcategoryName]) {
        acc[subcategoryName] = {
          clones: [],
          usedRegionIds: []
        };
      }
      acc[subcategoryName].clones.push({
        quizId: quiz._id,
        region: quiz.region.regionName,
        regionId: quiz.region._id.toString(),
        createdAt: quiz.createdAt
      });
      acc[subcategoryName].usedRegionIds.push(quiz.region._id.toString());
      return acc;
    }, {});

    // console.log("Grouped Quiz Clones Info:", JSON.stringify(quizClonesInfo, null, 2));

    const quizQuery = this.quizModel
      .find(filter)
      .sort(sortOptions)
      .populate('createdBy')
      .populate('region')
      .skip(skip)
      .limit(limit);

    const quizPromise = quizQuery.exec();
    const totalCountPromise = this.quizModel.countDocuments(filter).exec();

    const [result, totalCount] = await Promise.all([
      quizPromise,
      totalCountPromise,
    ]);

    // Format date strings and add clone information
    const data = result.map((quiz: any) => {
      const formattedCreatedAt = formatDate(quiz.createdAt);
      const formattedUpdatedAt = formatDate(quiz.updatedAt);
      const subcategoryName = quiz.subcategory.subcategoryName;
      const cloneData = quizClonesInfo[subcategoryName] || { clones: [], usedRegionIds: [] };
      
      return {
        ...quiz.toObject(),
        createdAt: formattedCreatedAt,
        updatedAt: formattedUpdatedAt,
        cloneInfo: {
          totalClones: cloneData.clones.length,
          clones: cloneData.clones,
          usedRegionIds: cloneData.usedRegionIds,
        }
      };
    });

    return { data, totalCount };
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

  async quizImageUpload(quizImage: any) {
    const uploadPromises: Promise<string>[] = [];

    for (const myfile of quizImage) {
      const bufferData = fs.readFileSync(myfile.path);
      const originalName = myfile.originalname.replace(/\s/g, '');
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

      uploadPromises.push(uploadPromise);
    }

    const uploadedUrls = await Promise.all(uploadPromises);

    return {
      quizImageURL: uploadedUrls,
    };
  }

  getBlobNameFromUrl(blobUrl: string) {
    const urlParts = blobUrl.split('/')[4];
    return urlParts;
  }

  async deleteImages(id: string, imageId: string) {
    const blobName = this.getBlobNameFromUrl(imageId);
    const blockBlobClient = this.getBlobClient(blobName);
    let quizData: any;
    try {
      await blockBlobClient.delete();
      quizData = await this.quizModel
        .findOneAndUpdate(
          { _id: id, 'questions.options.image': imageId },
          { $set: { 'questions.$[q].options.$[opt].image': null } },
          {
            new: true,
            arrayFilters: [
              { 'q.options.image': imageId },
              { 'opt.image': imageId },
            ],
          },
        )
        .lean()
        .exec();
    } catch (error) {
      console.error(`Error deleting blob "${blobName}": ${error.message}`);
      throw error;
    }

    return {
      quizImages: quizData.questions,
    };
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

  async getQuizById(id: string): Promise<any> {
    let quiz;

    // Check if the provided id is a valid MongoDB ObjectId
    if (mongoose.isValidObjectId(id)) {
      // If it's a valid ObjectId, find the quiz by _id
      quiz = await this.quizModel.findById(id).populate('createdBy').lean();
    } else {
      // If it's not a valid ObjectId, assume it's a subcategoryname
      quiz = await this.quizModel
        .findOne({ 'subcategory.subcategoryName': id, deletedAt: null })
        .populate('createdBy')
        .lean();
    }

    if (!quiz) {
      throw new HttpException('Quiz not found', HttpStatus.NOT_FOUND);
    }
    return quiz;
  }

  async updateQuizById(id: string, req: any): Promise<any> {
    try {
      const translate = new Translate({
        key: process.env.GOOGLE_TRANSLATION_KEY,
      });

      const quiz: any = await this.quizModel.findById(id).exec();

      if (!quiz) {
        throw new HttpException('Quiz not found', HttpStatus.OK);
      }

      if (quiz.deletedAt !== null) {
        throw new HttpException('Quiz not found', HttpStatus.OK);
      }

      const existingQuiz = await this.quizModel.findOne({
        'subcategory.subcategoryName': req.body.subcategory.subcategoryName,
        region: new mongoose.Types.ObjectId(req.body.region),
        _id: { $ne: id }, // Check that the _id is not the same
        deletedAt: null,
      });

      if (existingQuiz) {
        throw new Error(
          'Quiz with the same subcategory name and region already exists.',
        );
      }

      req.body.lastmodifiedby = req.user._id;

      const allLanguages = await this.languageModel
        .find({ deletedAt: null, isSelected: true })
        .select('languageCode languageName _id')
        .lean();

      async function translateOptions(options) {
        const translatedOptions = [];
        for (const option of options) {
          const translations = await Promise.all(
            allLanguages.map(async ({ languageName, languageCode, _id }) => {
              try {
                const result = await translate.translate(
                  option.value,
                  languageCode,
                );
                const resultField = option.isTitle ? 'title' : 'value';

                return {
                  languageName: languageName,
                  languageId: _id,
                  [resultField]: result[0],
                };
              } catch (error) {
                console.error(
                  `Translation failed for ${option.value} in ${languageCode}:`,
                  error,
                );
                return {
                  languageName: languageName,
                  languageId: _id,
                  [option.isTitle ? 'title' : 'value']: option.value,
                };
              }
            }),
          );
          translatedOptions.push({
            ...option,
            translations,
          });
        }
        return translatedOptions;
      }

      // Function to translate the question array
      async function translateQuestionArray(questionArray) {
        const translatedQuestions = [];

        for (const q of questionArray) {
          const translatedTitle = await translateOptions([
            { value: q.title, isTitle: true },
          ]);
          const translatedOptions = await translateOptions(q.options);
          translatedQuestions.push({
            ...q,
            title: translatedTitle[0].value,
            translations: translatedTitle[0].translations,
            options: translatedOptions,
          });
        }

        return translatedQuestions;
      }

      const resultData: any = await translateQuestionArray(req.body.questions);

      const updatedBody = {
        ...req.body,
        questions: resultData,
      };

      updatedBody.region = new mongoose.Types.ObjectId(updatedBody.region);
      const quizData = await this.quizModel
        .findByIdAndUpdate(id, updatedBody, { new: true })
        .lean();

      return quizData;
    } catch (error) {
      console.log(error);
    }
  }

  async deleteQuiz(id: string): Promise<any> {
    const quiz: any = await this.quizModel.findById(id);

    if (!quiz) {
      throw new HttpException('quiz not found', HttpStatus.OK);
    }

    if (quiz.deletedAt !== null) {
      throw new HttpException('quiz already deleted', HttpStatus.OK);
    }

    const deletedAt = new Date();
    await this.quizModel.findByIdAndUpdate(id, { deletedAt });
    return;
  }
}

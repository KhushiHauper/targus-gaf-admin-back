import { HttpException, HttpStatus, Injectable, Res } from '@nestjs/common';
import { CreateProductcronjobDto } from './dto/create-productcronjob.dto';
import { UpdateProductcronjobDto } from './dto/update-productcronjob.dto';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  ProductCronJob,
  productCronJobDocument,
} from './productcronjob.schema';
import { Cron, CronExpression } from '@nestjs/schedule';
import axios from 'axios';
import * as fs from 'fs';
import { Product, ProductDocument } from '../products/products.schema';
import {
  subcategory,
  subcategoryDocument,
} from 'src/subcategories/subcategories.schema';
import { Translate as TranslateType } from '@google-cloud/translate/build/src/v2';
import { Language, LanguageDocument } from 'src/language/language.schema';
//import { attr } from 'cheerio/lib/api/attributes';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { Translate } = require('@google-cloud/translate').v2;

@Injectable()
export class ProductcronjobService {
  private translate: typeof TranslateType;
  constructor(
    @InjectModel(Product.name)
    private productModel: Model<ProductDocument>,
    @InjectModel(ProductCronJob.name)
    private productCronJobModel: Model<productCronJobDocument>,
    @InjectModel(subcategory.name)
    private subcategoryModel: Model<subcategoryDocument>,
    @InjectModel(Language.name)
    private languageModel: Model<LanguageDocument>,
  ) {
    this.translate = Translate;
  }

  async create(createProductcronjobDto: any): Promise<any> {
    try {
      const productcronjob: any = new this.productCronJobModel(
        createProductcronjobDto,
      );
      return productcronjob.save();
    } catch (error) {
      throw error;
    }
  }

  async getProductCronJobs(
    page: number,
    limit: number,
    sort: string,
    search: string,
    sortBy: string,
    status: string,
  ): Promise<any> {
    const skip = (page - 1) * limit;
    const filter = {};

    const sortOptions: any = { cronJobName: 1 };

    if (sort) {
      sortOptions[sort] = sortBy === 'asc' ? -1 : 1;
    }

    if (search) {
      filter['cronJobName'] = { $regex: search, $options: 'i' };
    }

    if (status) {
      filter['status'] = { $eq: status };
    }

    const productCronJobsQuery = this.productCronJobModel
      .find(filter)
      .sort(sortOptions)
      .skip(skip)
      .limit(limit);

    const productCronJobsPromise = productCronJobsQuery.exec();
    const totalCountPromise = this.productCronJobModel
      .countDocuments(filter)
      .exec();

    const [data, totalCount] = await Promise.all([
      productCronJobsPromise,
      totalCountPromise,
    ]);

    return { data, totalCount };
  }

  async deleteProductCronJob(id: string): Promise<any> {
    const productCronJob = await this.productCronJobModel.findById(id);

    if (!productCronJob) {
      throw new HttpException('productCronJob not found', HttpStatus.OK);
    }

    await this.productCronJobModel.findByIdAndDelete(id);
    return;
  }

  async getProductCronJobById(id: string): Promise<any> {
    const productCronJob = await this.productCronJobModel.findById(id).lean();
    if (!productCronJob) {
      throw new HttpException('productCronJob not found', HttpStatus.OK);
    }

    return productCronJob;
  }

  async updateProductCronJobById(
    id: string,
    updateProductCronJobDto: any,
  ): Promise<productCronJobDocument> {
    const productCronJob = await this.productCronJobModel.findById(id).exec();

    if (!productCronJob) {
      throw new HttpException('productCronJob not found', HttpStatus.OK);
    }

    Object.assign(productCronJob, updateProductCronJobDto);

    return await productCronJob.save();
  }

  @Cron(CronExpression.EVERY_2_HOURS)
  async handleCron(@Res() res: Response) {
    const laptopCronJob = await this.productCronJobModel
      .findOne({
        cronJobPurpose: 'Laptop',
      })
      .exec();

    if (!laptopCronJob) {
      console.error('Laptop cron job not found');
      return;
    }

    if (!laptopCronJob.status) {
      console.error('Laptop cron job is Disabled');
      return;
    }

    // Set isRunning to true before starting the cron job
    await this.productCronJobModel.updateOne(
      { _id: laptopCronJob._id },
      { isRunning: true },
    );

    try {
      // Fetch laptop products from Icecat with pagination and process them in batches of 10
      const fetchLaptopsFromIcecat = async () => {
        let totalFetched = 0;
        let page = 0; // Start at page 0
        const limit = parseInt(laptopCronJob.count);
        const batchSize = 10; // Fetch 10 products at a time
        let emptyPageCount = 0;

        while (totalFetched < limit) {
          const data = JSON.stringify({
            searchString: laptopCronJob.searchString,
            sort: ['updated', 'desc'],
            params: laptopCronJob.brand
              ? {
                  keyword: laptopCronJob.searchString,
                  categoryId: '151',
                  supplierLocalName: laptopCronJob.brand?.toLowerCase(),
                }
              : {
                  keyword: laptopCronJob.searchString,
                  categoryId: '151',
                },
            codes: {
              ean: [],
              mpn: [],
            },
            facetParams: [],
            p: page, // Pagination starts at 0 and increases for each iteration
          });

          const config = {
            method: 'post',
            maxBodyLength: Infinity,
            url: 'https://icecat.biz/search/rest/get-products-list',
            headers: {
              'Content-Type': 'application/json',
              Cookie:
                'SId=l66cd84e0083bc4.49657880_5e3329bc7055588908b9866d6395d615af3c02d0; acceptCookie=1; ULocation=WW%7Cen; PHPSESSID=nr8ka0vl8lstoqdc8qm387u0kd; crossDomainAuth=nGzxMSiJlUXb9zApHLEJxHdSjR83wfHK',
            },
            data: data,
          };

          try {
            const response = await axios.request(config);
            const products = response.data.products;

            if (products.length === 0) {
              emptyPageCount++;
              if (emptyPageCount >= 2) {
                console.log(
                  'Two consecutive pages returned zero products. Stopping fetch.',
                );
                break; // Stop the loop if two consecutive pages have no products
              }
            } else {
              emptyPageCount = 0; // Reset counter if products were found
            }

            console.log(
              `Fetched ${products.length} products from Icecat on page ${page}.`,
            );

            // Fetch details for each product and save them
            for (const product of products) {
              if (totalFetched >= limit) break; // Stop if we've reached the limit

              const productId = product.product_id;

              // Check if product already exists in the database
              const existingProduct = await this.productModel
                .findOne({ icecatReferenceNumber: productId })
                .exec();

              if (existingProduct) {
                continue; // Skip if it's a duplicate
              }

              const productDetails = await this.fetchProductDetails(productId);

              if (productDetails) {
                // Save product data to the database
                const productData = {
                  productName: productDetails.title,
                  description: productDetails.description,
                  modelNumber: productDetails.modelNumber,
                  icecatReferenceNumber: productDetails.icecat_id,
                  status: 'active',
                  brand: productDetails.brand,
                  model: productDetails.model,
                  category: '665d5b495e932236c1b39414',
                  subcategory: '65fb75ab48dff088bbd952df',
                  regions: '66e9231a6881e7092fcf91f2',
                  addProductFrom: 'icecat',
                  productImages: [productDetails.images],
                  productImagesURL: [productDetails.images],
                  attributes: productDetails.attributes,
                };

                const newProduct = new this.productModel(productData);

                await newProduct.save();

                console.log(
                  `Model: ${productId}, Brand:${productDetails.brand}, Title: ${productDetails.title} - saved to DB.`,
                );

                totalFetched++;
              }
            }

            page++; // Increment page number for the next batch
          } catch (error) {
            console.error('Error fetching laptops from Icecat:', error);
          }
        }
      };

      // Run the Icecat fetcher
      await fetchLaptopsFromIcecat();
    } catch (error) {
      console.error('Cron job failed:', error);
    } finally {
      // Set isRunning to false after the cron job completes (success or failure)
      await this.productCronJobModel.updateOne(
        { _id: laptopCronJob._id },
        { isRunning: false },
      );
    }
  }

  translateProductDetails = async (productDetails) => {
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
        // const [titleTranslation, descriptionTranslation] = await Promise.all([
        const [titleTranslation] = await Promise.all([
          translate.translate(productDetails.title, languageCode),
          // translate.translate(productDetails.description, languageCode),
        ]);
        translations.push({
          languageName: languageName,
          value: [
            { productName: titleTranslation[0] },
            // { description: descriptionTranslation[0] },
          ],
          languageId: _id,
        });
      }),
    );

    return translations;
  };

  // Fetch detailed data for each product from Icecat
  fetchProductDetails = async (productId) => {
    const detailConfig = {
      method: 'get',
      url: `https://live.icecat.biz/api?shopname=abhishek_targus&lang=en&content=&icecat_id=${productId}&app_key=2c6R2xQUHRXveZ8KtsKP2GWngmXSBs41`,
      headers: {
        'Content-Type': 'application/json',
      },
    };
    const subcategoryFound: any = await this.subcategoryModel
      .findById('65fb75ab48dff088bbd952df')
      .populate({
        path: 'supportedAttributes', // Populate 'supportedAttributes' first
        populate: {
          path: 'supportedUnits', // Then populate 'supportedUnits' inside 'supportedAttributes'
        },
      })
      .exec();

    if (!subcategoryFound) {
      console.error('Subcategory not found');
      return;
    }

    const SpecificUnitAttributes = [
      { attributeName: 'Width', Unit: 'Millimeter' },
      { attributeName: 'Depth', Unit: 'Millimeter' },
      { attributeName: 'Height', Unit: 'Millimeter' },
    ];

    try {
      const detailedResponse = await axios.request(detailConfig);
      const title = detailedResponse?.data?.data?.GeneralInfo?.Title?.replace(
        /[\/?=]/g,
        ' ',
      );
      const brand = detailedResponse?.data?.data?.GeneralInfo?.Brand;
      const icecat_id = detailedResponse?.data?.data?.GeneralInfo?.IcecatId;
      const description =
        detailedResponse?.data?.data?.GeneralInfo?.SummaryDescription
          ?.LongSummaryDescription;
      const images = detailedResponse?.data?.data?.Image?.LowPic;
      const modelNumber =
        detailedResponse?.data?.data?.GeneralInfo?.ProductName;
      const model =
        detailedResponse?.data?.data?.GeneralInfo?.ProductFamily?.Value +
        ' ' +
        detailedResponse?.data?.data?.GeneralInfo?.ProductSeries?.Value;
      const manufacturerPartNumber =
        detailedResponse?.data?.data?.GeneralInfo?.BrandPartCode;

      // Feature groups array from detailedResponse
      const featureGroups = detailedResponse?.data?.data?.FeaturesGroups || [];

      // Prepare an array to store the matching attributes and their values
      const attributes = [];

      // Iterate over each supported attribute from the subcategory
      for (const attribute of subcategoryFound.supportedAttributes) {
        const attributeName = attribute.attributeName;

        // Loop over featureGroups and match the attribute name with Features in each FeatureGroup
        featureGroups.forEach((group) => {
          group.Features.forEach((feature) => {
            const featureName = feature?.Feature?.Name?.Value;

            // Check if the feature name matches the supported attribute name
            if (
              featureName &&
              featureName.toLowerCase() ===
                (attribute.icecatName
                  ? attribute.icecatName.toLowerCase()
                  : attributeName.toLowerCase())
            ) {
              let filteredUnits = attribute.supportedUnits;

              // Check if the attribute belongs to the specific attributes array
              const specificAttribute = SpecificUnitAttributes.find(
                (item) => item.attributeName === attributeName,
              );

              if (specificAttribute) {
                // Filter supported units based on the unit name specified in the specific attributes array
                filteredUnits = filteredUnits.filter(
                  (unit) => unit.name === specificAttribute.Unit,
                );
              }

              // If match is found, construct the attribute object and push it into the attributes array
              const attributeObject = {
                attributeName: attributeName,
                unit: filteredUnits[0]
                  ? {
                      _id: filteredUnits[0]._id,
                      name: filteredUnits[0].name,
                    }
                  : {},
                value: feature?.Value || feature?.RawValue || '',
              };
              attributes.push(attributeObject);
            }
          });
        });
      }

      return {
        title,
        brand,
        icecat_id,
        description,
        images,
        model,
        modelNumber,
        manufacturerPartNumber,
        attributes,
      };
    } catch (error) {
      console.error(`Failed to fetch details for product ${productId}:`, error);
      return null;
    }
  };

  async isLaptopCronJobRunning(): Promise<boolean> {
    const laptopCronJob = await this.productCronJobModel
      .findOne({ cronJobPurpose: 'Laptop' })
      .exec();
    return laptopCronJob && laptopCronJob.isRunning ? true : false;
  }

  async isLaptopCronJobDisabled(): Promise<boolean> {
    const laptopCronJob = await this.productCronJobModel
      .findOne({ cronJobPurpose: 'Laptop' })
      .exec();
    return laptopCronJob && laptopCronJob.status ? false : true;
  }

  // @Cron(CronExpression.EVERY_12_HOURS) // Adjust the schedule as needed
  // async updateProductAttributesCron() {
  //   console.log('Starting product attributes update cron job...');

  //   const last30Minutes = new Date();
  //   last30Minutes.setMinutes(last30Minutes.getMinutes() - 30);

  //   try {
  //     // Fetch up to 5 products with non-null Icecat number and matching subcategory
  //     const productsToUpdate = await this.productModel
  //       .find({
  //         icecatReferenceNumber: { $ne: null },
  //         subcategory: '65fb75ab48dff088bbd952df', // Replace with your subcategory ID
  //         updatedAt: { $lt: last30Minutes },
  //       })
  //       .limit(1000)
  //       .exec();

  //     console.log(`Found ${productsToUpdate.length} products to update.`);

  //     for (const product of productsToUpdate) {
  //       const productId = product.icecatReferenceNumber;

  //       // Fetch the latest product details from Icecat
  //       const updatedProductDetails = await this.fetchProductUpdateDetails(
  //         productId,
  //       );

  //       if (updatedProductDetails) {
  //         // Update the product attributes in the database
  //         await this.productModel.updateOne(
  //           { _id: product._id },
  //           {
  //             productName: updatedProductDetails.title,
  //             description: updatedProductDetails.description,
  //             modelNumber: updatedProductDetails.modelNumber,
  //             brand: updatedProductDetails.brand,
  //             model: updatedProductDetails.model,
  //             productImages: [updatedProductDetails.images],
  //             productImagesURL: [updatedProductDetails.images],
  //             attributes: updatedProductDetails.attributes,
  //             manufacturerPartNumber:
  //               updatedProductDetails.manufacturerPartNumber,
  //           },
  //         );

  //         console.log(
  //           `Product ID: ${product._id}, Model: ${updatedProductDetails.modelNumber} updated successfully.`,
  //         );
  //       } else {
  //         console.log(
  //           `Failed to fetch details for product ${productId}. Skipping update.`,
  //         );
  //       }
  //     }

  //     console.log('Product attributes update cron job completed.');
  //   } catch (error) {
  //     console.error('Error during product attributes update cron job:', error);
  //   }
  // }

  // async fetchProductUpdateDetails(productId: string) {
  //   const detailConfig = {
  //     method: 'get',
  //     url: `https://live.icecat.biz/api?shopname=abhishek_targus&lang=en&content=&icecat_id=${productId}&app_key=2c6R2xQUHRXveZ8KtsKP2GWngmXSBs41`,
  //     headers: {
  //       'Content-Type': 'application/json',
  //     },
  //   };
  //   const subcategoryFound: any = await this.subcategoryModel
  //     .findById('65fb75ab48dff088bbd952df') // Replace with your subcategory ID
  //     .populate({
  //       path: 'supportedAttributes',
  //       populate: {
  //         path: 'supportedUnits',
  //       },
  //     })
  //     .exec();

  //   if (!subcategoryFound) {
  //     console.error('Subcategory not found');
  //     return null;
  //   }

  //   const SpecificUnitAttributes = [
  //     { attributeName: 'Width', Unit: 'Millimeter' },
  //     { attributeName: 'Depth', Unit: 'Millimeter' },
  //     { attributeName: 'Height', Unit: 'Millimeter' },

  //   ];

  //   try {
  //     const detailedResponse = await axios.request(detailConfig);
  //     const title = detailedResponse?.data?.data?.GeneralInfo?.Title?.replace(
  //       /[\/?=]/g,
  //       ' ',
  //     );
  //     const brand = detailedResponse?.data?.data?.GeneralInfo?.Brand;
  //     const icecat_id = detailedResponse?.data?.data?.GeneralInfo?.IcecatId;
  //     const description =
  //       detailedResponse?.data?.data?.GeneralInfo?.SummaryDescription
  //         ?.LongSummaryDescription;
  //     const images = detailedResponse?.data?.data?.Image?.LowPic;
  //     const modelNumber =
  //       detailedResponse?.data?.data?.GeneralInfo?.ProductName;
  //     const model = `${
  //       detailedResponse?.data?.data?.GeneralInfo?.ProductFamily?.Value || ''
  //     } ${
  //       detailedResponse?.data?.data?.GeneralInfo?.ProductSeries?.Value || ''
  //     }`;
  //     const manufacturerPartNumber =
  //       detailedResponse?.data?.data?.GeneralInfo?.BrandPartCode;

  //     const featureGroups = detailedResponse?.data?.data?.FeaturesGroups || [];
  //     const attributes = [];

  //     for (const attribute of subcategoryFound.supportedAttributes) {
  //       const attributeName = attribute.attributeName;

  //       featureGroups.forEach((group) => {
  //         group.Features.forEach((feature) => {
  //           const featureName = feature?.Feature?.Name?.Value;
  //           if (
  //             featureName &&
  //             featureName.toLowerCase() ===
  //               (attribute.icecatName
  //                 ? attribute.icecatName.toLowerCase()
  //                 : attributeName.toLowerCase())
  //           ) {
  //             let filteredUnits = attribute.supportedUnits;

  //             // Check if the attribute belongs to the specific attributes array
  //             const specificAttribute = SpecificUnitAttributes.find(
  //               (item) => item.attributeName === attributeName,
  //             );

  //             if (specificAttribute) {
  //               // Filter supported units based on the unit name specified in the specific attributes array
  //               filteredUnits = filteredUnits.filter(
  //                 (unit) => unit.name === specificAttribute.Unit,
  //               );
  //             }

  //             const attributeObject = {
  //               attributeName: attributeName,
  //               unit: filteredUnits[0]
  //                 ? {
  //                     _id: filteredUnits[0]._id,
  //                     name: filteredUnits[0].name,
  //                   }
  //                 : {},
  //               value: feature?.Value || feature?.RawValue || '',
  //             };
  //             attributes.push(attributeObject);
  //           }
  //         });
  //       });
  //     }

  //     return {
  //       title,
  //       brand,
  //       icecat_id,
  //       description,
  //       images,
  //       model,
  //       modelNumber,
  //       manufacturerPartNumber,
  //       attributes,
  //     };
  //   } catch (error) {
  //     console.error(`Failed to fetch details for product ${productId}:`, error);
  //     return null;
  //   }
  // }

  @Cron(CronExpression.EVERY_5_HOURS)
  async handleMonitorCron(@Res() res: Response) {
    const monitorCronJob = await this.productCronJobModel
      .findOne({
        cronJobPurpose: 'Computer Monitor',
      })
      .exec();

    if (!monitorCronJob) {
      console.error('Monitor cron job not found');
      return;
    }

    if (!monitorCronJob.status) {
      console.error('Monitor cron job is Disabled');
      return;
    }

    // Set isRunning to true before starting the cron job
    await this.productCronJobModel.updateOne(
      { _id: monitorCronJob._id },
      { isRunning: true },
    );

    try {
      // Fetch laptop products from Icecat with pagination and process them in batches of 10
      const fetchMonitorsFromIcecat = async () => {
        let totalFetched = 0;
        let page = 0; // Start at page 0
        const limit = parseInt(monitorCronJob.count);
        const batchSize = 10; // Fetch 10 products at a time
        let emptyPageCount = 0;

        while (totalFetched < limit) {
          const data = JSON.stringify({
            searchString: monitorCronJob.searchString,
            sort: ['updated', 'desc'],
            params: monitorCronJob.brand
              ? {
                  keyword: monitorCronJob.searchString,
                  categoryId: '222',
                  supplierLocalName: monitorCronJob.brand?.toLowerCase(),
                }
              : {
                  keyword: monitorCronJob.searchString,
                  categoryId: '222',
                },
            codes: {
              ean: [],
              mpn: [],
            },
            facetParams: [],
            p: page, // Pagination starts at 0 and increases for each iteration
          });

          const config = {
            method: 'post',
            maxBodyLength: Infinity,
            url: 'https://icecat.biz/search/rest/get-products-list',
            headers: {
              'Content-Type': 'application/json',
              Cookie:
                'SId=l66cd84e0083bc4.49657880_5e3329bc7055588908b9866d6395d615af3c02d0; acceptCookie=1; ULocation=WW%7Cen; PHPSESSID=nr8ka0vl8lstoqdc8qm387u0kd; crossDomainAuth=nGzxMSiJlUXb9zApHLEJxHdSjR83wfHK',
            },
            data: data,
          };

          try {
            const response = await axios.request(config);
            const products = response.data.products;

            if (products.length === 0) {
              emptyPageCount++;
              if (emptyPageCount >= 2) {
                console.log(
                  'Two consecutive pages returned zero products. Stopping fetch.',
                );
                break; // Stop the loop if two consecutive pages have no products
              }
            } else {
              emptyPageCount = 0; // Reset counter if products were found
            }
            console.log(
              `Fetched ${products.length} products from Icecat on page ${page}.`,
            );

            // Fetch details for each product and save them
            for (const product of products) {
              if (totalFetched >= limit) break; // Stop if we've reached the limit

              const productId = product.product_id;

              // Check if product already exists in the database
              const existingProduct = await this.productModel
                .findOne({ icecatReferenceNumber: productId })
                .exec();

              if (existingProduct) {
                continue; // Skip if it's a duplicate
              }

              const productDetails = await this.fetchMonitorProductDetails(
                productId,
              );

              if (productDetails) {
                // Save product data to the database
                const productData = {
                  productName: productDetails.title,
                  description: productDetails.description,
                  modelNumber: productDetails.modelNumber,
                  icecatReferenceNumber: productDetails.icecat_id,
                  status: 'active',
                  brand: productDetails.brand,
                  model: productDetails.model,
                  category: '66f3aed8b0f03f34a64befd7',
                  subcategory: '66f3a527b0f03f34a63e4ca1',
                  regions: '66e9231a6881e7092fcf91f2',
                  addProductFrom: 'icecat',
                  productImages: [productDetails.images],
                  productImagesURL: [productDetails.images],
                  attributes: productDetails.attributes,
                };

                const newProduct = new this.productModel(productData);

                await newProduct.save();

                console.log(
                  `Model: ${productId}, Brand:${productDetails.brand}, Title: ${productDetails.title} - saved to DB.`,
                );

                totalFetched++;
              }
            }

            page++; // Increment page number for the next batch
          } catch (error) {
            console.error('Error fetching laptops from Icecat:', error);
          }
        }
      };

      // Run the Icecat fetcher
      await fetchMonitorsFromIcecat();
    } catch (error) {
      console.error('Cron job failed:', error);
    } finally {
      // Set isRunning to false after the cron job completes (success or failure)
      await this.productCronJobModel.updateOne(
        { _id: monitorCronJob._id },
        { isRunning: false },
      );
    }
  }

  translateMonitorProductDetails = async (productDetails) => {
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
        // const [titleTranslation, descriptionTranslation] = await Promise.all([
        const [titleTranslation] = await Promise.all([
          translate.translate(productDetails.title, languageCode),
          // translate.translate(productDetails.description, languageCode),
        ]);
        translations.push({
          languageName: languageName,
          value: [
            { productName: titleTranslation[0] },
            // { description: descriptionTranslation[0] },
          ],
          languageId: _id,
        });
      }),
    );

    return translations;
  };

  // Fetch detailed data for each product from Icecat
  fetchMonitorProductDetails = async (productId) => {
    const detailConfig = {
      method: 'get',
      url: `https://live.icecat.biz/api?shopname=abhishek_targus&lang=en&content=&icecat_id=${productId}&app_key=2c6R2xQUHRXveZ8KtsKP2GWngmXSBs41`,
      headers: {
        'Content-Type': 'application/json',
      },
    };
    const subcategoryFound: any = await this.subcategoryModel
      .findById('66f3a527b0f03f34a63e4ca1')
      .populate({
        path: 'supportedAttributes', // Populate 'supportedAttributes' first
        populate: {
          path: 'supportedUnits', // Then populate 'supportedUnits' inside 'supportedAttributes'
        },
      })
      .exec();

    if (!subcategoryFound) {
      console.error('Subcategory not found');
      return;
    }

    try {
      const detailedResponse = await axios.request(detailConfig);
      const title = detailedResponse?.data?.data?.GeneralInfo?.Title?.replace(
        /[\/?=]/g,
        ' ',
      );
      const brand = detailedResponse?.data?.data?.GeneralInfo?.Brand;
      const icecat_id = detailedResponse?.data?.data?.GeneralInfo?.IcecatId;
      const description =
        detailedResponse?.data?.data?.GeneralInfo?.SummaryDescription
          ?.LongSummaryDescription;
      const images = detailedResponse?.data?.data?.Image?.LowPic;
      const modelNumber =
        detailedResponse?.data?.data?.GeneralInfo?.ProductName;
      const model =
        detailedResponse?.data?.data?.GeneralInfo?.ProductFamily?.Value +
        ' ' +
        detailedResponse?.data?.data?.GeneralInfo?.ProductSeries?.Value;
      const manufacturerPartNumber =
        detailedResponse?.data?.data?.GeneralInfo?.BrandPartCode;

      // Feature groups array from detailedResponse
      const featureGroups = detailedResponse?.data?.data?.FeaturesGroups || [];

      // Prepare an array to store the matching attributes and their values
      const attributes = [];

      // Iterate over each supported attribute from the subcategory
      for (const attribute of subcategoryFound.supportedAttributes) {
        const attributeName = attribute.attributeName;
        console.log(attribute);
        // Loop over featureGroups and match the attribute name with Features in each FeatureGroup
        featureGroups.forEach((group) => {
          group.Features.forEach((feature) => {
            const featureName = feature?.Feature?.Name?.Value;

            // Check if the feature name matches the supported attribute name
            if (
              featureName &&
              featureName.toLowerCase() ===
                (attribute.icecatName
                  ? attribute.icecatName.toLowerCase()
                  : attributeName.toLowerCase())
            ) {
              // If match is found, construct the attribute object and push it into the attributes array
              const attributeObject = {
                attributeName: attributeName,
                unit: attribute.supportedUnits[0]
                  ? {
                      _id: attribute.supportedUnits[0]._id,
                      name: attribute.supportedUnits[0].name,
                    }
                  : {}, // Get the 0th unit if present, else an empty object
                value: feature?.Value || feature?.RawValue || '', // Get feature's value
              };
              attributes.push(attributeObject);
            }
          });
        });
      }

      return {
        title,
        brand,
        icecat_id,
        description,
        images,
        model,
        modelNumber,
        manufacturerPartNumber,
        attributes,
      };
    } catch (error) {
      console.error(`Failed to fetch details for product ${productId}:`, error);
      return null;
    }
  };

  async isMonitorCronJobRunning(): Promise<boolean> {
    const monitorCronJob = await this.productCronJobModel
      .findOne({ cronJobPurpose: 'Computer Monitor' })
      .exec();
    return monitorCronJob && monitorCronJob.isRunning ? true : false;
  }

  async isMonitorCronJobDisabled(): Promise<boolean> {
    const monitorCronJob = await this.productCronJobModel
      .findOne({ cronJobPurpose: 'Computer Monitor' })
      .exec();
    return monitorCronJob && monitorCronJob.status ? false : true;
  }

  @Cron(CronExpression.EVERY_7_HOURS)
  async handleTabletCron(@Res() res: Response) {
    const tabletCronJob = await this.productCronJobModel
      .findOne({
        cronJobPurpose: 'Tablet',
      })
      .exec();

    if (!tabletCronJob) {
      console.error('Tablet cron job not found');
      return;
    }

    if (!tabletCronJob.status) {
      console.error('Tablet cron job is Disabled');
      return;
    }

    // Set isRunning to true before starting the cron job
    await this.productCronJobModel.updateOne(
      { _id: tabletCronJob._id },
      { isRunning: true },
    );

    try {
      // Fetch laptop products from Icecat with pagination and process them in batches of 10
      const fetchTabletsFromIcecat = async () => {
        let totalFetched = 0;
        let page = 0; // Start at page 0
        const limit = parseInt(tabletCronJob.count);
        const batchSize = 10; // Fetch 10 products at a time
        let emptyPageCount = 0;

        while (totalFetched < limit) {
          const data = JSON.stringify({
            searchString: tabletCronJob.searchString,
            sort: ['updated', 'desc'],
            params: tabletCronJob.brand
              ? {
                  keyword: tabletCronJob.searchString,
                  categoryId: '897',
                  supplierLocalName: tabletCronJob.brand?.toLowerCase(),
                }
              : {
                  keyword: tabletCronJob.searchString,
                  categoryId: '897',
                },
            codes: {
              ean: [],
              mpn: [],
            },
            facetParams: [],
            p: page, // Pagination starts at 0 and increases for each iteration
          });

          const config = {
            method: 'post',
            maxBodyLength: Infinity,
            url: 'https://icecat.biz/search/rest/get-products-list',
            headers: {
              'Content-Type': 'application/json',
              Cookie:
                'SId=l66cd84e0083bc4.49657880_5e3329bc7055588908b9866d6395d615af3c02d0; acceptCookie=1; ULocation=WW%7Cen; PHPSESSID=nr8ka0vl8lstoqdc8qm387u0kd; crossDomainAuth=nGzxMSiJlUXb9zApHLEJxHdSjR83wfHK',
            },
            data: data,
          };

          try {
            const response = await axios.request(config);
            const products = response.data.products;

            if (products.length === 0) {
              emptyPageCount++;
              if (emptyPageCount >= 2) {
                console.log(
                  'Two consecutive pages returned zero products. Stopping fetch.',
                );
                break; // Stop the loop if two consecutive pages have no products
              }
            } else {
              emptyPageCount = 0; // Reset counter if products were found
            }

            console.log(
              `Fetched ${products.length} products from Icecat on page ${page}.`,
            );

            // Fetch details for each product and save them
            for (const product of products) {
              if (totalFetched >= limit) break; // Stop if we've reached the limit

              const productId = product.product_id;

              // Check if product already exists in the database
              const existingProduct = await this.productModel
                .findOne({ icecatReferenceNumber: productId })
                .exec();

              if (existingProduct) {
                continue; // Skip if it's a duplicate
              }

              const productDetails = await this.fetchTabletProductDetails(
                productId,
              );

              if (productDetails) {
                // Save product data to the database
                const productData = {
                  productName: productDetails.title,
                  description: productDetails.description,
                  modelNumber: productDetails.modelNumber,
                  icecatReferenceNumber: productDetails.icecat_id,
                  status: 'active',
                  brand: productDetails.brand,
                  model: productDetails.model,
                  category: '66f3af19b0f03f34a64c57c1',
                  subcategory: '662a5271642470572e335a1e',
                  regions: '66e9231a6881e7092fcf91f2',
                  addProductFrom: 'icecat',
                  productImages: [productDetails.images],
                  productImagesURL: [productDetails.images],
                  attributes: productDetails.attributes,
                };

                const newProduct = new this.productModel(productData);

                await newProduct.save();

                console.log(
                  `Model: ${productId}, Brand:${productDetails.brand}, Title: ${productDetails.title} - saved to DB.`,
                );

                totalFetched++;
              }
            }

            page++; // Increment page number for the next batch
          } catch (error) {
            console.error('Error fetching laptops from Icecat:', error);
          }
        }
      };

      // Run the Icecat fetcher
      await fetchTabletsFromIcecat();
    } catch (error) {
      console.error('Cron job failed:', error);
    } finally {
      // Set isRunning to false after the cron job completes (success or failure)
      await this.productCronJobModel.updateOne(
        { _id: tabletCronJob._id },
        { isRunning: false },
      );
    }
  }

  translateTabletProductDetails = async (productDetails) => {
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
        // const [titleTranslation, descriptionTranslation] = await Promise.all([
        const [titleTranslation] = await Promise.all([
          translate.translate(productDetails.title, languageCode),
          // translate.translate(productDetails.description, languageCode),
        ]);
        translations.push({
          languageName: languageName,
          value: [
            { productName: titleTranslation[0] },
            // { description: descriptionTranslation[0] },
          ],
          languageId: _id,
        });
      }),
    );

    return translations;
  };

  // Fetch detailed data for each product from Icecat
  fetchTabletProductDetails = async (productId) => {
    const detailConfig = {
      method: 'get',
      url: `https://live.icecat.biz/api?shopname=abhishek_targus&lang=en&content=&icecat_id=${productId}&app_key=2c6R2xQUHRXveZ8KtsKP2GWngmXSBs41`,
      headers: {
        'Content-Type': 'application/json',
      },
    };
    const subcategoryFound: any = await this.subcategoryModel
      .findById('662a5271642470572e335a1e')
      .populate({
        path: 'supportedAttributes', // Populate 'supportedAttributes' first
        populate: {
          path: 'supportedUnits', // Then populate 'supportedUnits' inside 'supportedAttributes'
        },
      })
      .exec();

    if (!subcategoryFound) {
      console.error('Subcategory not found');
      return;
    }

    try {
      const detailedResponse = await axios.request(detailConfig);
      const title = detailedResponse?.data?.data?.GeneralInfo?.Title?.replace(
        /[\/?=]/g,
        ' ',
      );
      const brand = detailedResponse?.data?.data?.GeneralInfo?.Brand;
      const icecat_id = detailedResponse?.data?.data?.GeneralInfo?.IcecatId;
      const description =
        detailedResponse?.data?.data?.GeneralInfo?.SummaryDescription
          ?.LongSummaryDescription;
      const images = detailedResponse?.data?.data?.Image?.LowPic;
      const modelNumber =
        detailedResponse?.data?.data?.GeneralInfo?.ProductName;
      const model =
        detailedResponse?.data?.data?.GeneralInfo?.ProductFamily?.Value +
        ' ' +
        detailedResponse?.data?.data?.GeneralInfo?.ProductSeries?.Value;
      const manufacturerPartNumber =
        detailedResponse?.data?.data?.GeneralInfo?.BrandPartCode;

      // Feature groups array from detailedResponse
      const featureGroups = detailedResponse?.data?.data?.FeaturesGroups || [];

      // Prepare an array to store the matching attributes and their values
      const attributes = [];

      // Iterate over each supported attribute from the subcategory
      for (const attribute of subcategoryFound.supportedAttributes) {
        const attributeName = attribute.attributeName;
        console.log(attributeName);
        // Loop over featureGroups and match the attribute name with Features in each FeatureGroup
        featureGroups.forEach((group) => {
          group.Features.forEach((feature) => {
            const featureName = feature?.Feature?.Name?.Value;

            // Check if the feature name matches the supported attribute name
            if (
              featureName &&
              featureName.toLowerCase() === attributeName.toLowerCase()
            ) {
              // If match is found, construct the attribute object and push it into the attributes array
              const attributeObject = {
                attributeName: attributeName,
                unit: attribute.supportedUnits[0]
                  ? {
                      _id: attribute.supportedUnits[0]._id,
                      name: attribute.supportedUnits[0].name,
                    }
                  : {}, // Get the 0th unit if present, else an empty object
                value: feature?.Value || feature?.RawValue || '', // Get feature's value
              };
              attributes.push(attributeObject);
            }
          });
        });
      }

      return {
        title,
        brand,
        icecat_id,
        description,
        images,
        model,
        modelNumber,
        manufacturerPartNumber,
        attributes,
      };
    } catch (error) {
      console.error(`Failed to fetch details for product ${productId}:`, error);
      return null;
    }
  };

  async isTabletCronJobRunning(): Promise<boolean> {
    const tabletCronJob = await this.productCronJobModel
      .findOne({ cronJobPurpose: 'Tablet' })
      .exec();
    return tabletCronJob && tabletCronJob.isRunning ? true : false;
  }

  async isTabletCronJobDisabled(): Promise<boolean> {
    const tabletCronJob = await this.productCronJobModel
      .findOne({ cronJobPurpose: 'Tablet' })
      .exec();
    return tabletCronJob && tabletCronJob.status ? false : true;
  }
}

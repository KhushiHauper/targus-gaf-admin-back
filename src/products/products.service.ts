// eslint-disable-next-line prettier/prettier
/* eslint-disable @typescript-eslint/no-var-requires */
/* eslint-disable prettier/prettier */
/* eslint-disable @typescript-eslint/no-unused-vars */
import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Product, ProductDocument } from './products.schema';
import { Master, MasterDocument } from 'src/master/master.schema';

import { Model } from 'mongoose';
import { formatDate } from 'src/services/common.services';
import { Types } from 'mongoose';
import * as ShopifyClient from 'shopify-api-node';
import { Region, RegionDocument } from 'src/regions/regions.schema';
import { Accessory, AccessoryDocument } from 'src/accessory/accessory.schema';
import { Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  subcategory,
  subcategoryDocument,
} from 'src/subcategories/subcategories.schema';
import cheerio from 'cheerio';
import * as puppeteer from 'puppeteer';
import OpenAI from 'openai';
import axios from 'axios';
import * as fs from 'fs';
import * as ExcelJS from 'exceljs';
const pdf = require('pdf-parse');
const util = require('util');
const exec = util.promisify(require('child_process').exec);
const path = require('path');
import { Language, LanguageDocument } from 'src/language/language.schema';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { Translate } = require('@google-cloud/translate').v2;
import { Translate as TranslateType } from '@google-cloud/translate/build/src/v2';
import * as mongoose from 'mongoose';
import { Retailer, RetailerDocument } from 'src/retailers/retailers.schema';
import { Pages, PagesDocument } from 'src/pages/pages.schema';
import * as XLSX from 'xlsx';
import { BlobServiceClient, BlockBlobClient } from '@azure/storage-blob';
require('dotenv').config();
import { MongoClient, ObjectId } from 'mongodb';
import { BRAND_SERIES_MAP_LISTS } from './Constants/Products.constant';
import { text } from 'stream/consumers';
import { isEqual } from 'lodash';
import { Unit, UnitDocument } from 'src/units/units.schema';
import { EmailService } from 'src/services/updateproduct_email.service';
@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);
  private readonly openai: OpenAI;
  private translate: typeof TranslateType;
  azureConnection = process.env.CONNECTION_STRING;
  containerName = process.env.CONTAINER_NAME;
  constructor(
    @InjectModel(Product.name)
    private productModel: Model<ProductDocument>,
    @InjectModel(Region.name) private regionModel: Model<RegionDocument>,
    @InjectModel(Accessory.name)
    private accessoryModel: Model<AccessoryDocument>,
    @InjectModel(subcategory.name)
    private subcategoryModel: Model<subcategoryDocument>,
    @InjectModel(Language.name)
    private languageModel: Model<LanguageDocument>,
    @InjectModel(Retailer.name)
    private retailerModel: Model<RetailerDocument>,
    @InjectModel(Pages.name)
    private pagesModel: Model<MasterDocument>,
    @InjectModel(Master.name)
    private mastersModel: Model<any>,
    @InjectModel(Unit.name)
    private unitModel: Model<UnitDocument>,
    private readonly emailService: EmailService,
 
  ) {
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY, // defaults to process.env["OPENAI_API_KEY"]
    });
    this.translate = Translate;
  }

  findById(id: string): Promise<ProductDocument> {

    return this.productModel.findById(id).exec();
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

  async create(createProductDto: any): Promise<any> {
    try {
      const translate = new Translate({
        key: process.env.GOOGLE_TRANSLATION_KEY,
      });
      createProductDto.productName = createProductDto.displayName
      const { productName, regions, description } = createProductDto;

      // Check if a duplicate combination of product name and region exists
      const existingProduct = await this.productModel.findOne({
        productName,
        regions: { $all: regions },
        deletedAt: null,
      });

      if (existingProduct) {
        throw new HttpException(
          'A product with the same name and region already exists.',
          HttpStatus.OK,
        );
      }

      const translations = [];

      const allLanguages = await this.languageModel
        .find({ deletedAt: null, isSelected: true })
        .select('languageCode languageName _id')
        .lean();

      try {
        await Promise.all(
          allLanguages.map(async ({ languageName, languageCode, _id }) => {
            // const [productNameTranslation, descriptionTranslation] =
            const [productNameTranslation] =
              await Promise.all([
                translate.translate(productName, languageCode),
                // translate.translate(description, languageCode),
              ]);
            translations.push({
              languageName: languageName,
              value: [
                {
                  productName: productNameTranslation[0],
                },
                // {
                //   description: descriptionTranslation[0],
                // },
              ],
              languageId: _id,
            });
          }),
        );
      } catch (error) { }
      // Add all languages from array1 to the translations array

      createProductDto.translations = translations;

      //displayName
      const displayNameArr = [];
      if (createProductDto.productName) displayNameArr.push(createProductDto.productName);
      if (createProductDto.modelNumber) displayNameArr.push(`(${createProductDto.modelNumber})`);
      createProductDto.displayName = displayNameArr.join(' ');
      let modelNumberText = createProductDto.modelNumber;
      createProductDto.familyName = createProductDto.displayName.replace(createProductDto.brand, '').replace('(' + modelNumberText + ')', '').trim();

      const product = new this.productModel(createProductDto);
      return product.save();
    } catch (error) {
      throw error;
    }
  }

  async downloadPDF(url) {
    try {
      const response = await axios.get(url, {
        responseType: 'arraybuffer',
      });
      return response.data;
    } catch (error) {
      console.error('Error downloading PDF:', error);
      throw error;
    }
  }

  async readPDF(pdfData) {
    try {
      const dataBuffer = Buffer.from(pdfData);
      const data = await pdf(dataBuffer);

      // Extracted text from the PDF
      const text = await data.text;
      return text;
    } catch (error) {
      console.error('Error reading PDF:', error);
      throw error;
    }
  }

  //No-Proxy
  async fetchHtmlAndExtractDivHP(url: string) {
    try {
      // Find the index of "shop"
      const shopIndex = url.indexOf('/shop/');

      // Extract the substring after "shop"
      const result = url.substring(shopIndex + 6);

      const encodedPath = encodeURIComponent(result);

      const baseURL = 'https://www.hp.com/us-en/shop/app/api/web/graphql/page/';
      const finalURL = `${baseURL}${encodedPath}/async`;

      // Fetch HTML data from the URL
      const response = await axios.get(finalURL, {
        headers: {
          'User-Agent': 'PostmanRuntime/7.36.3',
          Accept: '*/*',
          'Accept-Encoding': 'gzip, deflate, br',
          Connection: 'keep-alive',
        },
      });

      // Fetch HTML data from the URL
      const responseOfHTML = await axios.get(url, {
        headers: {
          'User-Agent': 'PostmanRuntime/7.36.3',
          Accept: '*/*',
          'Accept-Encoding': 'gzip, deflate, br',
          Connection: 'keep-alive',
        },
      });

      // Load the HTML into Cheerio
      const $ = cheerio.load(responseOfHTML.data);

      // Find the div with the specified class
      const productContainer = $('.product-container');

      // Extract product name (h1 text) from the found div
      const productName = productContainer.find('h1').text().trim();

      // Extract model number (sku div text) from the found div
      const modelNumber = productContainer
        .find('.sku')
        .text()
        .replace('Product #', '')
        .trim();

      // Find the div with the specified attributes
      const targetDiv = $(
        'div[data-index="0"].slick-slide.slick-active.slick-current',
      );

      // Extract the src attribute from the img tag within the found div
      const srcUrl = targetDiv.find('img').attr('src');

      const specsData =
        response.data.data.page.pageComponents.pdpTechSpecs
          .technical_specifications;

      return { srcUrl, specsData, modelNumber, productName };
    } catch (error) {
      throw new Error(
        `Error fetching HTML or extracting div: ${error.message}`,
      );
    }
  }

  //Proxy
  async fetchHtmlAndExtractDivForDell(url: string) {
    try {
      // Fetch HTML data from the URL
      // const randomProxy = await this.getRandomProxy();
      const response = await axios.get(url, {
        headers: {
          'User-Agent': 'PostmanRuntime/7.36.3',
          Accept: '*/*',
          'Accept-Encoding': 'gzip, deflate, br',
          Connection: 'keep-alive',
        },
      });

      const html = response.data;
      // Load HTML into Cheerio
      const $ = cheerio.load(html);
      const specsArray = [];

      // Iterate through each li element
      $('ul.specs li').each((index, element) => {
        const titleElement = $(element).find('.h5');
        const title = titleElement.text().trim();

        const contentElement = $(element).find('p, div');
        const content = contentElement.text().trim();

        // Create an object with title and content
        const specObject = {
          [title]: content,
        };

        // Push the object to the array
        specsArray.push(specObject);
      });

      // Convert the array to a JSON string
      const specsJson = JSON.stringify(specsArray, null, 2);
      const imageDiv = $('#mgal-img-1').html();

      return { specsJson, imageDiv };
    } catch (error) {
      console.log(error);
      return { specsJson: '', imageDiv: '' };
    }
  }

  //Proxy
  async scrapingLenovoSearchProductForAttribute(productName: any) {
    // const randomProxy = await this.getRandomProxy();
    const apiUrl = `https://psref.lenovo.com/api/product/Compare/LoadSpecData?ProductKey=${productName}&t=20240131170559283`;
    try {
      const response = await axios.get(apiUrl);

      const data = JSON.parse(
        response.data.data.GeneralSpecData[0].GeneralSpecJson,
      );

      // const result = data.ProductList[0];

      return data.data.SpecData;
    } catch (error) {
      throw new Error(`Error calling Lenovo API: ${error.message}`);
    }
  }

  //Proxy
  async scrapingLenovoSearchProductForImage(productName: any) {
    // const randomProxy = await this.getRandomProxy();
    const apiUrl = `https://psref.lenovo.com/api/product/Photo/0?ProductKey=${productName}&t=20240131170559283`;

    try {
      const response = await axios.get(apiUrl);
      return response.data.data;
    } catch (error) {
      throw new Error(`Error calling Lenovo API: ${error.message}`);
    }
  }

  //Proxy
  async fetchHtmlAndExtractDivForAsus(url: string) {
    try {
      // const randomProxy = await this.getRandomProxy();
      // Fetch HTML data from the URL
      const response = await axios.get(url);
      const html = response.data;
      // Load HTML into Cheerio
      const $ = cheerio.load(html);

      // Function to extract all specifications into an object
      const extractAllTechSpecs = () => {
        const specs = {};
        $('.TechSpec__rowTable__1LR9D').each((i, element) => {
          const title = $(element).find('.rowTableTitle').text().trim();
          const value = $(element)
            .find('.TechSpec__rowTableItems__KYWXp')
            .text()
            .trim();
          if (title && value) {
            specs[title] = value;
          }
        });
        return specs;
      };

      // Extract all specifications
      const jsonData = extractAllTechSpecs();

      const targetDiv = $(
        'div[class*="TechSpec__rowTableItems__"][class*="TechSpec__rowImage__"]',
      );

      const imageDiv = targetDiv.html();

      return { jsonData, imageDiv };
    } catch (error) {
      return { jsonData: {}, imageDiv: '' }; // Return default empty values if unexpected error occurs
      // throw new Error(
      //   `Error fetching HTML or extracting div: ${error.message}`,
      // );
    }
  }

  //No-Proxy
  async fetchHtmlAndExtractDivForAcer(url: string, divClassId: string) {
    try {
      const response = await axios.get(url, {
        headers: {
          'User-Agent': 'PostmanRuntime/7.36.3',
          Accept: '*/*',
          'Accept-Encoding': 'gzip, deflate, br',
          Connection: 'keep-alive',
        },
      });

      const html = response.data;

      // Load HTML into Cheerio
      const $ = cheerio.load(html);

      const specTableBodyDivs = $('.spec-table__body');
      const titleHTML = $('.card__title').html();
      const modelHTML = $('.card__model--pdp-product').html();
      const descriptionHTML = $('.card__copy--pdp-product').html();
      // Iterate through each script tag and extract image URL
      let imageUrl: any;
      let brand: any;
      $('script[type="application/ld+json"]').each((index, element) => {
        const scriptContent = $(element).html();
        const jsonData = JSON.parse(scriptContent);
        if (jsonData.image) {
          imageUrl = jsonData.image;
          brand = jsonData.brand.name;
        }
      });

      const specTableData = [];

      specTableBodyDivs.each((index, element) => {
        const th = $(element).find('.spec-table__th').text().trim();
        const td = $(element).find('.spec-table__td').text().trim();

        // Create an object with th as key and td as value
        const rowData = { [th]: td };

        // Push the object into the specTableData array
        specTableData.push(rowData);
      });

      return {
        titleHTML,
        modelHTML,
        descriptionHTML,
        specTableData,
        brand,
        imageUrl,
      };
    } catch (error) {
      throw new Error(
        `Error fetching HTML or extracting div: ${error.message}`,
      );
    }
  }

  //No-Proxy
  async fetchHtmlAndExtractDivForMicrosoft(url: string) {
    try {
      const response = await axios.get(url, {
        headers: {
          'User-Agent': 'PostmanRuntime/7.36.3',
          Accept: '*/*',
          'Accept-Encoding': 'gzip, deflate, br',
          Connection: 'keep-alive',
        },
      });

      const html = response.data;

      // Load HTML into Cheerio
      const $ = cheerio.load(html);

      // Find the table with the specified class
      const table = $(
        'table.table.table-fixed.table-lg.table-first-col-highlight',
      );

      // Find the img tag with class card-img
      const imgTag = $('img.card-img');
      let validSrc = null;

      // Loop through all img tags with class card-img
      $('img.card-img').each((index, element) => {
        const srcAttribute = $(element).attr('src');

        // Check if src starts with the specified URL
        if (
          srcAttribute &&
          srcAttribute.startsWith('https://cdn-dynmedia-1.microsoft.com')
        ) {
          validSrc = srcAttribute;
          return false; // Stop the loop if a valid src is found
        }
      });

      // Find the tbody within the table
      const tbody = table.find('tbody');

      // Create an array to store the extracted data
      const dataArr = [];

      // Iterate through each row (tr) in the tbody
      tbody.find('tr').each((index, row) => {
        // console.log('339', index);
        const cells = $(row).find('td');

        // Extract data from the first column (td)
        let key: any;
        key = $(cells[0]).find('div').text().trim();
        if (!key) {
          key = $(cells[0]).text().trim();
        }

        // Select the third div within the td
        let thirdDiv: any;
        thirdDiv = $(cells[1]).find('div').eq(2);

        if (!thirdDiv || thirdDiv.text().trim().length === 0) {
          thirdDiv = $(cells[1]).find('div').eq(0);
        }

        // Extract information from the ul within the third div
        let value: any;
        value = thirdDiv.find('ul.c-list li').text().trim();

        if (!value) {
          value = thirdDiv.find('div').text().trim();
          if (!value) {
            value = thirdDiv.text().trim();
          }
        }

        const rowData = { [key]: value };

        // // Push the row data to the array
        dataArr.push(rowData);
      });

      return { dataArr, validSrc };
    } catch (error) {
      throw new Error(
        `Error fetching HTML or extracting div: ${error.message}`,
      );
    }
  }

  async getProductDataFromScrap(req: any, saveToDbFlag: any) {
    // console.log(497, req.body);
    const scrappingBrandCheckResult = await this.fetchScraperCheckData();
    const scrappingBrandCheck = scrappingBrandCheckResult.data; 
   
    try {
      if (req.body?.source === 'hp' || req.body?.brand === 'hp') {
        let isStopScraping = false;
        try {
          const hpBrandData = scrappingBrandCheck.find(
            (item) => item.brand.toLowerCase() === 'hp',
          );

          if (hpBrandData && hpBrandData.isStopScraping && saveToDbFlag) {
            console.log(
              'Skipping scraping for HP brand due to isStopScraping flag.',
            );
            return saveToDbFlag ? { isStopScraping: true } : { isStopScraping };
          }

          const categoryDetailsUrl =
            'https://support.hp.com/wcc-services/pdp/category-details';
          const requestBody = {
            tmsId: '1310427143101011137411113993131713106138',
            cc: 'us',
            lc: 'en',
            seriesOid: '',
            modelOid: req.body.productName,
          };

          let responseOfCategory;
          try {
            responseOfCategory = await axios.post(
              categoryDetailsUrl,
              requestBody,
            );
          } catch (error) {
            isStopScraping = true;
            console.error('Error fetching category details:', error.message);
            return saveToDbFlag ? null : { isStopScraping };
          }
          if (responseOfCategory.data.data.categoryList) {
            let result;
            try {
              result = await this.findObject(
                responseOfCategory.data.data.categoryList,
              );
            } catch (error) {
              isStopScraping = true;
              console.error('Error finding object:', error.message);
              return saveToDbFlag ? null : { isStopScraping };
            }

            if (result) {
              const specificationsUrl =
                'https://support.hp.com/wcc-services/documents/content';
              const requestBodyForSpecifications = {
                cc: 'us',
                lc: 'en',
                documentId: result?.documentID || '',
              };

              let responseOfSpesification;
              try {
                responseOfSpesification = await axios.post(
                  specificationsUrl,
                  requestBodyForSpecifications,
                );
              } catch (error) {
                isStopScraping = true;
                console.error('Error fetching specifications:', error.message);
                return saveToDbFlag ? null : { isStopScraping };
              }

              const htmlData = responseOfSpesification.data.data;

              let $;
              try {
                $ = cheerio.load(htmlData);
              } catch (error) {
                isStopScraping = true;
                console.error('Error loading HTML data:', error.message);
                return saveToDbFlag ? null : { isStopScraping };
              }

              let modelNumberValue;
              try {
                const modelNumberRow = $(
                  'strong:contains("Product Number")',
                ).closest('tr');
                modelNumberValue = modelNumberRow
                  .find('td:nth-child(2)')
                  .text()
                  .trim();

                if (!modelNumberValue) {
                  const desiredTr = $('tr:contains("Product Number")');
                  modelNumberValue = desiredTr.find('.para').text();
                }
              } catch (error) {
                isStopScraping = true;
                console.error('Error extracting model number:', error.message);
                return saveToDbFlag ? null : { isStopScraping };
              }

              let modifiedString;
              try {
                const h1Text = $('h1').text();
                modifiedString = h1Text.replace(
                  /Product Specifications(.*)/,
                  '',
                );
              } catch (error) {
                isStopScraping = true;
                console.error('Error modifying string:', error.message);
                return saveToDbFlag ? null : { isStopScraping };
              }

              if (typeof req.body.attributesArray === 'string') {
                try {
                  req.body.attributesArray = JSON.parse(
                    req.body.attributesArray,
                  );
                } catch (error) {
                  isStopScraping = true;
                  console.error(
                    'Failed to parse attributesArray:',
                    error.message,
                  );
                  return saveToDbFlag ? null : { isStopScraping };
                }
              }

              if (!Array.isArray(req.body.attributesArray)) {
                req.body.attributesArray = [req.body.attributesArray];
              }
              console.log(
                ' req.body.attributesArray',
                req.body.attributesArray,
              );
              req.body.attributesArray.forEach((attribute) => {
                try {
                  switch (attribute.attributeName) {
                    case 'AC adapter power':
                      const powerRow = $('strong:contains("Power")').closest(
                        'tr',
                      );
                      const powerValue = powerRow
                        .find('td:nth-child(2)')
                        .text()
                        .trim();
                      if (!powerValue) {
                        const desiredTr = $('tr:contains("Power supply")');
                        attribute.value = desiredTr.find('.para').text();
                      } else {
                        attribute.value = powerValue;
                      }
                      break;
                    case 'Display diagonal':
                      const displayRow = $(
                        'strong:contains("Display")',
                      ).closest('tr');
                      const displayValue = displayRow
                        .find('td:nth-child(2)')
                        .text()
                        .trim();
                      if (!displayValue) {
                        const desiredTr = $('tr:contains("Display")');
                        attribute.value = desiredTr.find('.para').text();
                      } else {
                        attribute.value = displayValue;
                      }
                      break;
                    case 'Width':
                      const widthRow = $(
                        'strong:contains("Dimensions")',
                      ).closest('tr');
                      const widthValue = widthRow
                        .find('td:nth-child(2)')
                        .text()
                        .trim();
                      if (!widthValue) {
                        const desiredTr = $('tr:contains("Dimensions")');
                        attribute.value = desiredTr.find('.para').text();
                      } else {
                        attribute.value = widthValue;
                      }
                      break;
                    case 'Cable lock slot type':
                      attribute.value = '';
                      break;
                    default:
                      break;
                  }
                } catch (error) {
                  isStopScraping = true;
                  console.error('Error processing attributes:', error.message);
                  return saveToDbFlag ? null : { isStopScraping };
                }
              });

              const resultData = {
                productName: modifiedString.trim(),
                modelNumber: modelNumberValue,
                model: modelNumberValue,
                description: '',
                productImages: [],
                brand: 'HP',
                warranty: '',
                attributes: req.body.attributesArray,
              };
              return saveToDbFlag
                ? resultData
                : { ...resultData, isStopScraping };
            }
          }

          return saveToDbFlag ? null : { isStopScraping };
        } catch (error) {
          isStopScraping = true;
          console.error('Unexpected error:', error.message);
          return saveToDbFlag ? null : { isStopScraping };
        }
      } else if (req.body.source === 'lenovo' || req.body?.brand === 'lenovo') {
        let isStopScraping = false;

        const lenovoBrandData = scrappingBrandCheck.find(
          (item) => item.brand.toLowerCase() === 'lenovo',
        );

        if (lenovoBrandData && lenovoBrandData.isStopScraping && saveToDbFlag) {
          console.log(
            'Skipping scraping for Lenovo brand due to isStopScraping flag.',
          );
          return saveToDbFlag ? { isStopScraping: true } : { isStopScraping };
        }

        try {
          let result, resultForAttribute, resultForImage;

          try {
            result = await this.scrapingLenovoSearchProduct(
              req.body.productName,
            );
          } catch (error) {
            isStopScraping = true;
            console.error('Error scraping Lenovo product:', error.message);
            return saveToDbFlag ? null : { isStopScraping };
          }

          try {
            resultForAttribute =
              await this.scrapingLenovoSearchProductForAttribute(
                req.body.productName,
              );
          } catch (error) {
            isStopScraping = true;
            console.error(
              'Error scraping Lenovo product attributes:',
              error.message,
            );
            return saveToDbFlag ? null : { isStopScraping };
          }

          try {
            resultForImage = await this.scrapingLenovoSearchProductForImage(
              req.body.productName,
            );
          } catch (error) {
            isStopScraping = true;
            console.error(
              'Error scraping Lenovo product images:',
              error.message,
            );
            return saveToDbFlag ? null : { isStopScraping };
          }

          const image = resultForImage[0].src;

          // Function to find the values for "Dimensions (WxDxH)" and "Physical Locks"
          function findDimensionsAndLocks(specObject) {
            let dimensionsValue;
            let locksValue;

            // Loop through the L2 array
            specObject.L2.forEach((feature) => {
              // Check if the feature is "Mechanical"
              if (feature.L2 === 'Mechanical') {
                // Loop through the Features array in the "Mechanical" section
                feature.Features.forEach((mechanicalFeature) => {
                  // Check if the feature is "Dimensions (WxDxH)"
                  if (mechanicalFeature.FName === 'Dimensions (WxDxH)') {
                    // Get the value of "Dimensions (WxDxH)"
                    dimensionsValue =
                      mechanicalFeature.FVs[0].FVGs[0].FVGItem[1].AttV;
                  }
                });
              }

              // Check if the feature is "Security"
              if (feature.L2 === 'Security') {
                // Loop through the Features array in the "Security" section
                feature.Features.forEach((securityFeature) => {
                  // Check if the feature is "Physical Locks"
                  if (securityFeature.FName === 'Physical Locks') {
                    // Get the value of "Physical Locks"
                    locksValue = securityFeature.FVs[0].FVGs[0].FVGItem[0].AttV;
                  }
                });
              }
            });

            // Return the values
            return { dimensions: dimensionsValue, locks: locksValue };
          }

          // Loop through the array of objects
          const resultArray = [];

          try {
            resultForAttribute.forEach((specObject) => {
              const { dimensions, locks } = findDimensionsAndLocks(specObject);

              // Check if either dimensions or locks is defined before adding to the array
              if (dimensions !== undefined || locks !== undefined) {
                resultArray.push({ dimensions, locks });
              }
            });
          } catch (error) {
            isStopScraping = true;
            console.error('Error processing attributes:', error.message);
            return saveToDbFlag ? null : { isStopScraping };
          }

          // Check if attributesArray is a string and parse it if necessary
          if (typeof req.body.attributesArray === 'string') {
            try {
              req.body.attributesArray = JSON.parse(req.body.attributesArray);
            } catch (error) {
              isStopScraping = true;
              console.error('Failed to parse attributesArray:', error.message);
              return saveToDbFlag ? null : { isStopScraping };
            }
          }

          // If attributesArray is not an array, wrap it in an array
          if (!Array.isArray(req.body.attributesArray)) {
            req.body.attributesArray = [req.body.attributesArray];
          }

          try {
            resultArray.forEach(({ dimensions, locks }) => {
              // Check if dimensions is defined, then update Width object
              if (dimensions !== undefined) {
                const widthAttribute = req.body.attributesArray.find(
                  (attr) => attr.attributeName === 'Width',
                );
                if (widthAttribute) {
                  widthAttribute.value = dimensions;
                }
              }

              // Check if locks is defined, then update Cable lock slot type object
              if (locks !== undefined) {
                const cableLockAttribute = req.body.attributesArray.find(
                  (attr) => attr.attributeName === 'Cable lock slot type',
                );
                if (cableLockAttribute) {
                  cableLockAttribute.value = locks;
                }
              }
            });
          } catch (error) {
            isStopScraping = true;
            console.error('Error updating attributes:', error.message);
            return saveToDbFlag ? null : { isStopScraping };
          }

          // Function to map attribute to its corresponding value in the JSON with specific mappings
          function mapAttributeToValue(attribute) {
            const attributeKey = attribute.attributeName;
            let mappedKey;

            switch (attributeKey) {
              case 'AC adapter power':
                mappedKey = 'Power Adapter';
                break;
              case 'Display diagonal':
                mappedKey = 'Display';
                break;
              // Add more cases for other specific mappings if needed
              default:
                // If no specific mapping, use the original attribute name
                mappedKey = attributeKey;
            }
            // Check if the mappedKey exists in the result object
            const value =
              mappedKey in result ? result[mappedKey] : attribute.value;

            // const value = result[mappedKey];
            return { ...attribute, value };
          }

          let finalData;
          try {
            // Applying the mapAttributeToValue function to each set of attributes in attributesArray
            finalData = req.body.attributesArray.map(mapAttributeToValue);
          } catch (error) {
            isStopScraping = true;
            console.error('Error mapping attribute values:', error.message);
            return saveToDbFlag ? null : { isStopScraping };
          }

          let mValue, detailValue;
          try {
            // Create a regular expression to match the value of M
            const regex = /M=([^'"]+)/;

            // Use the exec() method to get the match
            const match = regex.exec(result.Model);

            // Check if there's a match and get the value of M
            if (match && match[1]) {
              mValue = match[1];
            } else {
              console.log('M not found in the HTML string');
            }

            // Create a regular expression to match the text after "Detail/"
            const regexDetails = /\/Detail\/([^\/]+)/;

            // Use the exec() method to get the match
            const matchDetails = regexDetails.exec(result.Model);

            // Check if there's a match and get the value
            if (matchDetails && matchDetails[1]) {
              detailValue = matchDetails[1];
            } else {
              console.log('Value after Detail not found in the HTML string');
            }
          } catch (error) {
            isStopScraping = true;
            console.error('Error extracting model values:', error.message);
            return saveToDbFlag ? null : { isStopScraping };
          }

          const resultData = {
            productName: result.Product,
            modelNumber: mValue,
            model: detailValue,
            description: result.Processor,
            productImages: [image],
            brand: 'Lenovo',
            warranty: result['Base Warranty'],
            attributes: finalData,
          };

          return saveToDbFlag ? resultData : { ...resultData, isStopScraping };
        } catch (error) {
          isStopScraping = true;
          console.error('Unexpected error:', error.message);
          return saveToDbFlag ? null : { isStopScraping };
        }
      } else if (req.body.source === 'dell' || req.body?.brand === 'dell') {
        let isStopScraping = false;

        const dellBrandData = scrappingBrandCheck.find(
          (item) => item.brand.toLowerCase() === 'dell',
        );

        if (dellBrandData && dellBrandData.isStopScraping && saveToDbFlag) {
          console.log(
            'Skipping scraping for dell brand due to isStopScraping flag.',
          );
          return saveToDbFlag ? { isStopScraping: true } : { isStopScraping };
        }
        try {
          let specsJson, imageDiv;

          try {
            const result = await this.fetchHtmlAndExtractDivForDell(
              req.body.productName,
            );
            specsJson = result.specsJson;
            imageDiv = result.imageDiv;
          } catch (error) {
            isStopScraping = true;
            console.error(
              'Error fetching HTML and extracting div for Dell:',
              error.message,
            );
            return saveToDbFlag ? null : { isStopScraping };
          }

          let mergedObject;
          try {
            mergedObject = Object.assign({}, ...JSON.parse(specsJson));
          } catch (error) {
            isStopScraping = true;
            console.error('Error parsing specsJson:', error.message);
            return saveToDbFlag ? null : { isStopScraping };
          }

          const updatedSpecs: any = {};
          try {
            for (const key in mergedObject) {
              updatedSpecs[key] = mergedObject[key].replace(`${key}`, '');
            }
          } catch (error) {
            isStopScraping = true;
            console.error('Error updating specs:', error.message);
            return saveToDbFlag ? null : { isStopScraping };
          }

          let productCode;
          try {
            const pattern = /dell-laptops\/([^\/]+)/;
            const match = req.body.productName.match(pattern);
            if (match && match[1]) {
              productCode = match[1];
            } else {
              console.log('Product code not found in the URL');
            }
          } catch (error) {
            isStopScraping = true;
            console.error('Error extracting product code:', error.message);
            return saveToDbFlag ? null : { isStopScraping };
          }

          let productCodeForModel;
          try {
            const patternForModel = /spd\/([^\/]+)/;
            const matchForModel = req.body.productName.match(patternForModel);
            if (matchForModel && matchForModel[1]) {
              productCodeForModel = matchForModel[1];
            } else {
              console.log('Product code for model not found in the URL');
            }
          } catch (error) {
            isStopScraping = true;
            console.error(
              'Error extracting product code for model:',
              error.message,
            );
            return saveToDbFlag ? null : { isStopScraping };
          }

          // Check if attributesArray is a string and parse it if necessary
          if (typeof req.body.attributesArray === 'string') {
            try {
              req.body.attributesArray = JSON.parse(req.body.attributesArray);
            } catch (error) {
              isStopScraping = true;
              console.error('Failed to parse attributesArray:', error.message);
              return saveToDbFlag ? null : { isStopScraping };
            }
          }

          // If attributesArray is not an array, wrap it in an array
          if (!Array.isArray(req.body.attributesArray)) {
            req.body.attributesArray = [req.body.attributesArray];
          }

          try {
            req.body.attributesArray.forEach((attribute) => {
              switch (attribute.attributeName) {
                case 'AC adapter power':
                  attribute.value = updatedSpecs['Power'];
                  break;
                case 'Display diagonal':
                  attribute.value = updatedSpecs['Display'];
                  break;
                case 'Width':
                  attribute.value = updatedSpecs['Dimensions & Weight'];
                  break;
                case 'Cable lock slot type':
                  attribute.value = updatedSpecs['Cable'];
                  break;
                case 'DisplayPorts quantity':
                  attribute.value = updatedSpecs['Ports'];
                  break;
                case 'HDMI ports quantity':
                  attribute.value = updatedSpecs['Ports'];
                  break;
                default:
                  // Handle other cases if needed
                  break;
              }
            });
          } catch (error) {
            isStopScraping = true;
            console.error('Error updating attributes:', error.message);
            return saveToDbFlag ? null : { isStopScraping };
          }

          let src, alt;
          try {
            // Load HTML into Cheerio
            const $ = cheerio.load(imageDiv);

            // Extract src and alt from the img element
            src = $('img').attr('src');
            alt = $('img').attr('alt');
          } catch (error) {
            isStopScraping = true;
            console.error('Error loading HTML into Cheerio:', error.message);
            return saveToDbFlag ? null : { isStopScraping };
          }

          const resultData = {
            productName: productCode,
            modelNumber: alt,
            model: productCodeForModel,
            description: `${updatedSpecs.Processor} ${updatedSpecs['Operating System']}`,
            productImages: [src],
            brand: 'Dell',
            warranty: '',
            attributes: req.body.attributesArray,
          };

          return saveToDbFlag ? resultData : { ...resultData, isStopScraping };
        } catch (error) {
          isStopScraping = true;
          console.error('Unexpected error:', error.message);
          return saveToDbFlag ? null : { isStopScraping };
        }
      } else if (req.body.source === 'asus' || req.body?.brand === 'asus') {
        let isStopScraping = false;

        const asusBrandData = scrappingBrandCheck.find(
          (item) => item.brand.toLowerCase() === 'asus',
        );

        if (asusBrandData && asusBrandData.isStopScraping && saveToDbFlag) {
          console.log(
            'Skipping scraping for Asus brand due to isStopScraping flag.',
          );
          return saveToDbFlag ? { isStopScraping: true } : { isStopScraping };
        }
        try {
          let jsonData, imageDiv;

          try {
            const result = await this.fetchHtmlAndExtractDivForAsus(
              req.body.productName,
            );
            jsonData = result.jsonData;
            imageDiv = result.imageDiv;
            // console.log('result', result);
          } catch (error) {
            isStopScraping = true;
            console.error(
              'Error fetching HTML and extracting div for Asus:',
              error.message,
            );
            return saveToDbFlag ? null : { isStopScraping };
          }

          let src;
          try {
            const $ = cheerio.load(imageDiv);
            src = $('img').attr('src');
          } catch (error) {
            isStopScraping = true;
            console.error('Error loading HTML into Cheerio:', error.message);
            return saveToDbFlag ? null : { isStopScraping };
          }

          let productName;
          try {
            const regexPattern = /\/([^\/]+)\/techspec/i;
            const match = req.body.productName.match(regexPattern);
            if (match && match.length > 1) {
              productName = match[1];
            } else {
              console.log('No match found');
            }
          } catch (error) {
            isStopScraping = true;
            console.error('Error extracting product name:', error.message);
            return saveToDbFlag ? null : { isStopScraping };
          }

          // Check if attributesArray is a string and parse it if necessary
          if (typeof req.body.attributesArray === 'string') {
            try {
              req.body.attributesArray = JSON.parse(req.body.attributesArray);
            } catch (error) {
              isStopScraping = true;
              console.error('Failed to parse attributesArray:', error.message);
              return saveToDbFlag ? null : { isStopScraping };
            }
          }

          // If attributesArray is not an array, wrap it in an array
          if (!Array.isArray(req.body.attributesArray)) {
            req.body.attributesArray = [req.body.attributesArray];
          }

          try {
            req.body.attributesArray.forEach((attribute) => {
              switch (attribute.attributeName) {
                case 'AC adapter power':
                  attribute.value = jsonData['Power Supply'];
                  break;
                case 'Display diagonal':
                  attribute.value = jsonData['Display'];
                  break;
                case 'Width':
                  attribute.value = jsonData['Dimensions (W x D x H)'];
                  break;
                case 'Cable lock slot type':
                  attribute.value = jsonData['Cable'];
                  break;
                default:
                  // Handle other cases if needed
                  break;
              }
            });
          } catch (error) {
            isStopScraping = true;
            console.error('Error updating attributes:', error.message);
            return saveToDbFlag ? null : { isStopScraping };
          }

          const resultData = {
            productName: productName,
            modelNumber: productName,
            description: `${jsonData.Color} ${jsonData.Processor} ${jsonData.Memory}`,
            productImages: [src],
            brand: 'Asus',
            warranty: '',
            attributes: req.body.attributesArray,
          };

          return saveToDbFlag ? resultData : { ...resultData, isStopScraping };
        } catch (error) {
          isStopScraping = true;
          console.error('Unexpected error:', error.message);
          return saveToDbFlag ? null : { isStopScraping };
        }
      } else if (req.body.source === 'acer' || req.body?.brand === 'acer') {
        let isStopScraping = false;

        const acerBrandData = scrappingBrandCheck.find(
          (item) => item.brand.toLowerCase() === 'acer',
        );

        if (acerBrandData && acerBrandData.isStopScraping && saveToDbFlag) {
          console.log(
            'Skipping scraping for Acer brand due to isStopScraping flag.',
          );
          return saveToDbFlag ? { isStopScraping: true } : { isStopScraping };
        }
        try {
          let titleHTML,
            modelHTML,
            descriptionHTML,
            specTableData,
            imageUrl,
            brand;

          try {
            const result = await this.fetchHtmlAndExtractDivForAcer(
              req.body.productName,
              'spec-table__body',
            );
            titleHTML = result.titleHTML;
            modelHTML = result.modelHTML;
            descriptionHTML = result.descriptionHTML;
            specTableData = result.specTableData;
            imageUrl = result.imageUrl;
            brand = result.brand;
          } catch (error) {
            isStopScraping = true;
            console.error(
              'Error fetching HTML and extracting div for Acer:',
              error.message,
            );
            return saveToDbFlag ? null : { isStopScraping };
          }

          let dataObject;
          try {
            dataObject = specTableData.reduce((result, item) => {
              const key = Object.keys(item)[0]; // Assuming each object has only one key
              const value = item[key];
              result[key] = value;
              return result;
            }, {});
          } catch (error) {
            isStopScraping = true;
            console.error(
              'Error converting specTableData to dataObject:',
              error.message,
            );
            return saveToDbFlag ? null : { isStopScraping };
          }

          // Check if attributesArray is a string and parse it if necessary
          if (typeof req.body.attributesArray === 'string') {
            try {
              req.body.attributesArray = JSON.parse(req.body.attributesArray);
            } catch (error) {
              isStopScraping = true;
              console.error('Failed to parse attributesArray:', error.message);
              return saveToDbFlag ? null : { isStopScraping };
            }
          }

          // If attributesArray is not an array, wrap it in an array
          if (!Array.isArray(req.body.attributesArray)) {
            req.body.attributesArray = [req.body.attributesArray];
          }

          try {
            req.body.attributesArray.forEach((attribute) => {
              switch (attribute.attributeName) {
                case 'AC adapter power':
                  attribute.value = dataObject['Maximum Power Supply Wattage'];
                  break;
                case 'Display diagonal':
                  attribute.value = dataObject['Screen Size'];
                  break;
                case 'Width':
                  attribute.value = `${dataObject['Height']} ${dataObject['Width']} ${dataObject['Depth']}`;
                  break;
                case 'Cable lock slot type':
                  attribute.value = dataObject['Security Features'];
                  break;
                case 'Display resolution':
                  attribute.value = dataObject['Screen Resolution'];
                  break;
                case 'HDMI ports quantity ':
                  attribute.value = dataObject['Total Number of USB Ports'];
                  break;
                case 'Number of USB-A Ports':
                  attribute.value =
                    dataObject['Number of USB 3.2 Gen 1 Type-A Ports'];
                  break;
                case 'Number of USB-C Ports':
                  attribute.value = dataObject['Number of USB-C Ports'];
                  break;
                case 'Depth':
                  attribute.value = dataObject['Depth'];
                  break;
                default:
                  // Handle other cases if needed
                  break;
              }
            });
          } catch (error) {
            isStopScraping = true;
            console.error('Error updating attributes:', error.message);
            return saveToDbFlag ? null : { isStopScraping };
          }

          const resultData = {
            productName: titleHTML,
            modelNumber: modelHTML,
            description: descriptionHTML,
            productImages: [imageUrl],
            brand: brand,
            warranty: '',
            attributes: req.body.attributesArray,
          };

          return saveToDbFlag ? resultData : { ...resultData, isStopScraping };
        } catch (error) {
          isStopScraping = true;
          console.error('Unexpected error:', error.message);
          return saveToDbFlag ? null : { isStopScraping };
        }
      } else if (
        req.body.source === 'microsoft' ||
        req.body?.brand === 'microsoft'
      ) {
        let isStopScraping = false;

        const microsoftBrandData = scrappingBrandCheck.find(
          (item) => item.brand.toLowerCase() === 'microsoft',
        );

        if (
          microsoftBrandData &&
          microsoftBrandData.isStopScraping &&
          saveToDbFlag
        ) {
          console.log(
            'Skipping scraping for Microsoft brand due to isStopScraping flag.',
          );
          return saveToDbFlag ? { isStopScraping: true } : { isStopScraping };
        }
        try {
          let dataArr, validSrc;

          try {
            const result = await this.fetchHtmlAndExtractDivForMicrosoft(
              req.body.productName,
            );
            dataArr = result.dataArr;
            validSrc = result.validSrc;
          } catch (error) {
            isStopScraping = true;
            console.error(
              'Error fetching HTML and extracting div for Microsoft:',
              error.message,
            );
            return saveToDbFlag ? null : { isStopScraping };
          }

          let productName;
          try {
            const matches = req.body.productName.match(/\/([^/]+)#techspec/);
            productName = matches ? matches[1] : null;
          } catch (error) {
            isStopScraping = true;
            console.error(
              'Error extracting product name from URL:',
              error.message,
            );
            return saveToDbFlag ? null : { isStopScraping };
          }

          let mergedObject;
          try {
            mergedObject = dataArr.reduce((result, currentObject) => {
              for (const key in currentObject) {
                if (currentObject.hasOwnProperty(key)) {
                  result[key] = currentObject[key];
                }
              }
              return result;
            }, {});
          } catch (error) {
            isStopScraping = true;
            console.error('Error merging data objects:', error.message);
            return saveToDbFlag ? null : { isStopScraping };
          }

          // Check if attributesArray is a string and parse it if necessary
          if (typeof req.body.attributesArray === 'string') {
            try {
              req.body.attributesArray = JSON.parse(req.body.attributesArray);
            } catch (error) {
              isStopScraping = true;
              console.error('Failed to parse attributesArray:', error.message);
              return saveToDbFlag ? null : { isStopScraping };
            }
          }

          // If attributesArray is not an array, wrap it in an array
          if (!Array.isArray(req.body.attributesArray)) {
            req.body.attributesArray = [req.body.attributesArray];
          }

          try {
            req.body.attributesArray.forEach((attribute) => {
              switch (attribute.attributeName) {
                case 'AC adapter power':
                  attribute.value = mergedObject['Battery Capacities'];
                  break;
                case 'Display diagonal':
                  attribute.value = mergedObject['Display'];
                  break;
                case 'Width':
                  attribute.value =
                    mergedObject['Size and Weight'] ||
                    mergedObject['Dimensions'] ||
                    mergedObject['Size and weight18'] ||
                    mergedObject['Size and weight17'];
                  break;
                case 'Cable lock slot type':
                  attribute.value = mergedObject['Security Features'];
                  break;
                default:
                  // Handle other cases if needed
                  break;
              }
            });
          } catch (error) {
            isStopScraping = true;
            console.error('Error updating attributes:', error.message);
            return saveToDbFlag ? null : { isStopScraping };
          }

          const resultData = {
            productName: productName,
            modelNumber: productName,
            description: `${mergedObject.Processor} ${mergedObject.Software}`,
            productImages: [validSrc],
            brand: 'Microsoft surface',
            warranty:
              mergedObject.Warranty14 ||
              mergedObject.Warranty ||
              mergedObject.Warranty9 ||
              mergedObject.Warranty12,
            attributes: req.body.attributesArray,
          };

          return saveToDbFlag ? resultData : { ...resultData, isStopScraping };
        } catch (error) {
          isStopScraping = true;
          console.error('Unexpected error:', error.message);
          return saveToDbFlag ? null : { isStopScraping };
        }
      } else {
        // const randomProxy = await this.getRandomProxy();
        const pdfUrl = req.body.productName;

        // Regular expression to match the productId parameter
        const productIdRegex = /productId=([0-9]+)/;

        // Use the exec() method to extract the product ID
        const match = productIdRegex.exec(pdfUrl);

        // Check if there is a match and extract the product ID
        const productId = match ? match[1] : null;

        const fetchProductData = await axios.get(
          `https://live.icecat.biz/api?shopname=abhishek_targus&lang=en&content=&icecat_id=${productId}&app_key=2c6R2xQUHRXveZ8KtsKP2GWngmXSBs41`,
          // { proxy: randomProxy },
        );

        const modifiedAttributesArray = [...req.body.attributesArray]; // Create a copy to avoid modifying the original array

        // Loop through FeaturesGroups array
        for (const group of fetchProductData.data.data.FeaturesGroups) {
          // Loop through Features array of each group
          for (const feature of group.Features) {
            // Loop through attributesArray
            for (const attribute of modifiedAttributesArray) {
              // Check if the value in the Name object matches attributeName in attributesArray
              if (feature.Feature.Name.Value === attribute.attributeName) {
                // If there's a match, you can access the main object in FeaturesGroups
                attribute.value = feature.PresentationValue; // Add the value you want
                // Perform further actions if needed
              }
            }
          }
        }

        return {
          productName: fetchProductData.data.data.GeneralInfo.Title,
          modelNumber: fetchProductData.data.data.GeneralInfo.ProductName,
          description:
            fetchProductData.data.data.GeneralInfo.SummaryDescription
              .LongSummaryDescription,
          productImages: [fetchProductData.data.data.Image.HighPic],
          brand: fetchProductData.data.data.GeneralInfo.Brand,
          warranty:
            fetchProductData.data.data.GeneralInfo.Description.WarrantyInfo,
          subcategory: req.body.subcategory,
          category: req.body.category,
          attributes: modifiedAttributesArray,
        };
      }
    } catch (error) {
      console.log(error, 1162);
      throw error;
    }
  }

  async verifyAttributeData(req: any) {
    const cleanValue = (value: string) => value?.replace(/\s/g, '');
    const result = [];

    const cleanAndCompareObjects = async (object1: any, object2: any) => {
      const cleanedObject1 = { ...object1, value: cleanValue(object1.value) };
      const cleanedObject2 = { ...object2, value: cleanValue(object2.value) };

      if (cleanedObject1.attributeName === cleanedObject2.attributeName) {
        const isSimilar =
          cleanedObject1?.value?.includes(cleanedObject2.value) ||
          cleanedObject2?.value?.includes(cleanedObject1.value);

        if (isSimilar) {
          return cleanedObject1.value.length <= cleanedObject2.value.length
            ? cleanedObject1
            : cleanedObject2;
        } else {
          const payload = [cleanedObject1, cleanedObject2];
          const propmt = `Given the following array:\n${JSON.stringify(
            payload,
          )}\n\nCompare attributes between two objects, converting values in both objects if values has different units attached like mm,inch etc attached to the primary unit specified in the first object.  Return a response in json-format with one object with modified value.This format need to be follow strictly {
              value:"converted value for first object stritly Remove unneccessary  things from the value..for example Length,width,diplay diagonal (of format 43.9cm(17.3") should return 17.3),height accepted norm for dimensions return what is asked attributename  in unit specified in object}
        
            `;

          const completion = await this.openai.chat.completions.create({
            messages: [{ role: 'system', content: propmt }],
            response_format: { type: 'json_object' },
            model: 'gpt-4-turbo-preview',
          });

          return completion.choices[0].message.content
            ? {
              ...object1,
              value: JSON.parse(completion.choices[0].message.content).value,
            }
            : cleanedObject1;
        }
      }

      return null;
    };

    const compareArrays = async (array1: any, array2: any) => {
      for (const obj1 of array1) {
        for (const obj2 of array2) {
          const similarObject = await cleanAndCompareObjects(obj1, obj2);

          if (similarObject) {
            result.push(similarObject);
            break;
          }
        }
      }

      return result;
    };

    const resultArray = await compareArrays(
      req.body.attributeArray[0],
      req.body.attributeArray[1],
    );

    return result;
  }

  async getProductDataFromNoteb(req) {
    const url = req.body.url;

    // Launch Puppeteer and navigate to the URL
    const browser = await puppeteer.launch({
      userDataDir: './puppeteer_data',
      headless: true,
      timeout: 120000,
    });

    const page = await browser.newPage();
    await page.goto(url, { waitUntil: 'networkidle0' }); // Wait for the page to load completely

    const expandButton = await page.$('.showDetailsButton .showDetails');
    if (expandButton) {
      await expandButton.click();
    }

    // Generate the PDF with Puppeteer
    const pdfBuffer = await page.pdf({ format: 'A4' });

    // Generate a unique filename for the PDF (you can use a library like uuid)
    const pdfFileName = `${url.split('?')[1]}.pdf`;

    // Specify the directory where you want to save the PDF files
    const pdfDirectory = './pdfs';

    // Save the PDF to the specified directory
    fs.writeFileSync(path.join(pdfDirectory, pdfFileName), pdfBuffer as any);

    // Close the Puppeteer browser
    await browser.close();

    const pdfUrl = `${process.env.BACKEND_URL_LIVE}/pdfs/${pdfFileName}`;

    return pdfUrl;
  }

  // async getRandomProxy() {
  //   const proxyArray = [
  //     {
  //       protocol: 'http',
  //       host: '38.154.227.167',
  //       port: 5868,
  //       auth: {
  //         username: 'etlcrytt',
  //         password: 'lhbaic80og1c',
  //       },
  //     },
  //     {
  //       protocol: 'http',
  //       host: '185.199.229.156',
  //       port: 7492,
  //       auth: {
  //         username: 'etlcrytt',
  //         password: 'lhbaic80og1c',
  //       },
  //     },
  //     {
  //       protocol: 'http',
  //       host: '185.199.228.220',
  //       port: 7300,
  //       auth: {
  //         username: 'etlcrytt',
  //         password: 'lhbaic80og1c',
  //       },
  //     },
  //     {
  //       protocol: 'http',
  //       host: '185.199.231.45',
  //       port: 8382,
  //       auth: {
  //         username: 'etlcrytt',
  //         password: 'lhbaic80og1c',
  //       },
  //     },
  //     {
  //       protocol: 'http',
  //       host: '188.74.210.207',
  //       port: 6286,
  //       auth: {
  //         username: 'etlcrytt',
  //         password: 'lhbaic80og1c',
  //       },
  //     },
  //     {
  //       protocol: 'http',
  //       host: '188.74.183.10',
  //       port: 8279,
  //       auth: {
  //         username: 'etlcrytt',
  //         password: 'lhbaic80og1c',
  //       },
  //     },
  //     {
  //       protocol: 'http',
  //       host: '188.74.210.21',
  //       port: 6100,
  //       auth: {
  //         username: 'etlcrytt',
  //         password: 'lhbaic80og1c',
  //       },
  //     },
  //     {
  //       protocol: 'http',
  //       host: '45.155.68.129',
  //       port: 8133,
  //       auth: {
  //         username: 'etlcrytt',
  //         password: 'lhbaic80og1c',
  //       },
  //     },
  //     {
  //       protocol: 'http',
  //       host: '154.95.36.199',
  //       port: 6893,
  //       auth: {
  //         username: 'etlcrytt',
  //         password: 'lhbaic80og1c',
  //       },
  //     },
  //     {
  //       protocol: 'http',
  //       host: '45.94.47.66',
  //       port: 8110,
  //       auth: {
  //         username: 'etlcrytt',
  //         password: 'lhbaic80og1c',
  //       },
  //     },
  //   ];
  //   const randomIndex = Math.floor(Math.random() * proxyArray.length);
  //   return proxyArray[randomIndex];
  // }

  //Proxy
  async fetchIcecatData(searchparams, brand) {
    const updatedString = 'laptop ' + searchparams;

    const url = 'https://icecat.biz/search/rest/get-products-list';

    const payload = {
      searchString: updatedString,
      sort: ['', ''],
      tmp: '66a9de52c1e307.22614923',
      params: {
        supplierLocalName: brand,
        keyword: updatedString,
        categoryId: '151',
      },
      codes: {
        ean: [],
        mpn: [],
      },
      facetParams: [],
      p: 0,
    };

    const headers = {
      'Content-Type': 'application/json;charset=UTF-8',
      Accept: 'application/json, text/plain, */*',
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36',
      Origin: 'https://icecat.biz',
      Referer: `https://icecat.biz/en/search?keyword=${updatedString}&supplierLocalName=${brand}`,
      'Accept-Encoding': 'gzip, deflate, br, zstd',
      'Accept-Language': 'en-US,en;q=0.9',
      Cookie:
        'acceptCookie=1; PHPSESSID=56fulpjg826drsrbcgri98vrn6; SId=l65cb3e50485426.61553665_b45da183f5d6f54bffbb20e4e39780fc13777869; ULocation=WW%7Cen; crossDomainAuth=o356O135u4fDF8PfKBiZIkDSl1MflhL8',
    };

    const resp = await axios.post(url, payload, { headers });

    const newArray = resp?.data?.products.map((item) => ({
      main_picture: '',
      title: item.title,
      name: item.name,
      product_id: item.product_id,
      category_name: item.category_name,
      url: `https://icecat.us/rest/product-pdf?productId=${item.product_id}&lang=en`,
      mpn: item.mpn,
      source: 'icecat',
      sourceType: 'thirdParty',
    }));

    return newArray;
  }

  //Proxy
  async scrapingHPSearch(searchparams: any) {
    // const randomProxy = await this.getRandomProxy();
    const apiUrl = 'https://essearchapi-na.hawksearch.com/api/v2/autocomplete';
    const requestBody = {
      ClientGuid: 'bdeebee3d2b74c8ea58522bb1db61f8e',
      ClientData: {
        Custom: {
          JumpID: 'ma_home_bar_na_1_240204',
        },
        UserAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
        VisitorId: '0538fa9e-ef02-4763-a1dc-efab6e233aaf',
        VisitId: 'dd1ce544-a67f-4837-8807-ed94a4508b3d',
      },
      DisplayFullResponse: false,
      Keyword: searchparams,
      ProductCount: 5,
      Type: 'Product',
    };

    try {
      const response: any = await axios.post(apiUrl, requestBody, {
        // proxy: randomProxy,
      });

      // console.log(response.config.proxy.host);

      const data = response.data.Products;

      const newArray = data.map((item) => ({
        main_picture: '',
        title: item.ProductName,
        name: item.ProductName,
        product_id: item.Url,
        category_name: 'Laptops',
        url: '',
        mpn: '',
        source: 'HP',
        sourceType: 'manufacturer',
      }));
      return newArray;
    } catch (error) {
      throw new Error(`Error calling HP API: ${error.message}`);
    }
  }

  //Proxy
  async scrapingLenovoSearchProduct(productName: any) {
    // const randomProxy = await this.getRandomProxy();
    const apiUrl = `https://psref.lenovo.com/api/product/ModelList/ShowModel?t=20240129143858681&p=%7B%22ProductKey%22%3A%22${productName}%22%2C%22RemotePageIndex%22%3A0%2C%22SortText%22%3A%22Model%20asc%22%2C%22SearchText%22%3A%22%22%2C%22IsSearchExpAnd%22%3A%22true%22%2C%22sc%22%3A%22%22%2C%22country%22%3Anull%7D`;
    try {
      const response = await axios.get(apiUrl);
      const data = JSON.parse(response.data.data);

      const result = data.ProductList[0];

      return result;
    } catch (error) {
      throw new Error(`Error calling Lenovo API: ${error.message}`);
    }
  }

  //Proxy
  async scrapingDellSearch(searchparams: any) {
    try {
      const response = await axios.get(
        `https://www.dell.com/en-us/search/${searchparams}`,
        {
          params: { r: 36679, p: 1, ac: 'facetselect', t: 'Product' },
          // proxy: randomProxy,
          headers: {
            'User-Agent': 'PostmanRuntime/7.36.3',
            Accept: '*/*',
            'Accept-Encoding': 'gzip, deflate, br',
            Connection: 'keep-alive',
          },
        },
      );

      const html = response.data;

      // Load HTML into Cheerio
      const $ = cheerio.load(html);

      // Extract information from window.productsInfo
      const productsInfoScript = $(
        'script:contains("window.productsInfo")',
      ).html();
      // Extract the JSON string and parse it into an array
      const productsInfo = JSON.parse(productsInfoScript.match(/\[.*\]/)[0]);
      // console.log('productsInfo', productsInfo);
      const newArray = productsInfo.map((item) => ({
        main_picture: '',
        title: item.Title,
        name: item.Title,
        product_id: `https://www.dell.com/en-us/shop/dell-laptops/${item.Title.toLowerCase().replace(
          /\s+/g,
          '-',
        )}/spd/${item.VariantCode}/${item.ProductId}#tech-specs-anchor`,
        category_name: 'Laptops',
        url: '',
        mpn: '',
        source: 'dell',
        sourceType: 'manufacturer',
      }));
      // console.log(newArray);
      return newArray;
    } catch (error) {
      console.log(error);
    }
  }

  //Proxy
  async scrapingLenovoSearch(searchparams: any) {
    // const randomProxy = await this.getRandomProxy();
    const apiUrl = 'https://psref.lenovo.com/ajax/HomeHandler.ashx';

    // Convert searchparams to a string to ensure charAt can be called
    searchparams = String(searchparams);

    // Create a FormData object
    const formData = new FormData();
    formData.append('SearchContent', searchparams);
    formData.append('t', 'PreSearchForPerformance');
    if (!isNaN(searchparams.charAt(0))) {
      formData.append('SearchType', 'Model');
    } else {
      formData.append('SearchType', 'Normal');
    }
    // formData.append('SearchType', 'Model');
    try {
      // const response = await axios.post(apiUrl, requestBody);
      const response = await axios.post(apiUrl, formData, {
        // proxy: randomProxy,
        headers: {
          'Content-Type': 'multipart/form-data', // Set the content type to multipart/form-data
        },
      });

      const data = response.data;
      const newArray = data.map((item) => ({
        main_picture: '',
        title: item.ProductName,
        name: item.ProductName,
        product_id: item.ProductKey,
        category_name: 'Laptops',
        url: '',
        mpn: '',
        source: 'lenovo',
        sourceType: 'manufacturer',
      }));
      return newArray;
    } catch (error) {
      throw new Error(`Error calling Lenovo API: ${error.message}`);
    }
  }

  //Proxy
  async scrapingAsusSearch(searchparams: any) {
    // const randomProxy = await this.getRandomProxy();
    const response = await axios.get(
      `https://odinapi.asus.com/recent-data/apiv2/SearchSuggestion?SystemCode=asus&WebsiteCode=global&SearchKey=${searchparams}&SearchType=Products&RowLimit=5&siteID=www&sitelang=`,
      {
        // proxy: randomProxy,
      },
    );

    const asusData = response.data.Result[0]?.Content || [];

    const newArray = asusData.map((item) => ({
      main_picture: '',
      title: item.Title,
      name: item.Title,
      product_id: `${item.Url}techspec`,
      category_name: 'Laptops',
      url: '',
      mpn: '',
      source: 'asus',
      sourceType: 'manufacturer',
    }));

    return newArray;
  }

  //Proxy
  async scrapingAcerSearch(searchparams: any) {
    try {
      // const randomProxy = await this.getRandomProxy();
      const response = await axios.get(
        'https://www.acer.com/us-en/search/search-explore?',
        {
          params: { search: searchparams, suggest: 'acer ;0' },
          // proxy: randomProxy,
          headers: {
            'User-Agent': 'PostmanRuntime/7.36.3',
            Accept: '*/*',
            'Accept-Encoding': 'gzip, deflate, br',
            Connection: 'keep-alive',
          },
        },
      );

      const html = response.data;
      // console.log(html, 'html');
      // Load HTML into Cheerio
      const $ = cheerio.load(html);
      const h4Tags = $('h4.agw-fs-headline-s');

      const newArray = [];

      h4Tags.each((index, element) => {
        const aTag = $(element).find('a');
        const href = aTag.attr('href');
        const textContent = aTag.text();
        // console.log(textContent, 'textContent');
        // Create an object with title and product_id properties
        const product = {
          main_picture: '',
          title: textContent.trim(),
          name: textContent.trim(),
          product_id: `https://www.acer.com${href.trim()}`,
          category_name: 'Laptops',
          url: '',
          mpn: '',
          source: 'acer',
          sourceType: 'manufacturer',
        };

        // Push the product object into the products array
        newArray.push(product);
      });

      // console.log('newArray',newArray)
      return newArray;
    } catch (error) {
      console.log(1163, error);
    }
  }

  //No-Proxy
  async scrapingMicrosoftSearch(searchparams: any) {
    try {
      const response = await axios.get(
        'https://www.microsoft.com/en-us/surface/business',
        {
          headers: {
            'User-Agent': 'PostmanRuntime/7.36.3',
            Accept: '*/*',
            'Accept-Encoding': 'gzip, deflate, br',
            Connection: 'keep-alive',
          },
        },
      );

      const html = response.data;

      // Load HTML into Cheerio
      const $ = cheerio.load(html);

      // Select all <a> tags with the specified class
      const allATags = $('a.cta.text-primary');
      const newArray = [];
      // Loop through each <a> tag and get HTML content and href attribute
      allATags.each((index, element) => {
        const htmlContent = $(element).text();
        const hrefAttribute = $(element).attr('href');

        // Create an object with title and product_id properties
        const product = {
          main_picture: '',
          title: htmlContent.trim(),
          name: htmlContent.trim(),
          product_id: `${hrefAttribute}#techspec`,
          category_name: 'Laptops',
          url: '',
          mpn: '',
          source: 'microsoft',
          sourceType: 'manufacturer',
        };

        const convertedString = searchparams.toLowerCase().replace(/\s+/g, '-');
        if (product.product_id.toLowerCase().includes(convertedString)) {
          newArray.push(product);
        }
      });

      return newArray;
    } catch (error) { }
  }

  // async executeCurlCommand(searchparams) {
  //   const curlCommand = `curl -X POST -H "Cookie: NOTEBSESSID=tqt9pfgcds2oo7t41b9hllgguv" -F "keys=${searchparams}" https://noteb.com/search/lib/func/m_search.php`;

  //   const serverData = await exec(curlCommand);
  //   const result = JSON.parse(serverData.stdout);

  //   const newArray = result.map((item) => ({
  //     main_picture: '',
  //     title: item.model,
  //     name: item.model,
  //     product_id: item.id,
  //     category_name: 'Laptops',
  //     url: `https://noteb.com/model/model.php?model_id=${item.id}`,
  //     mpn: '',
  //     source: 'noteb',
  //     sourceType: 'thirdParty',
  //   }));
  //   return newArray;
  // }

  // async searchIceCatAPI(
  //   modelNumber,
  //   req,
  //   partNumebr,
  //   productName,
  //   modelNumberForIncludes,
  // ) {
  //   const searchParams = encodeURIComponent(modelNumber);
  //   // console.log('searchParams', modelNumber);
  //   try {
  //     // console.log('searchParams', searchParams);
  //     const resp = await axios.get(
  //       `https://icecat.biz/search/rest/sug-two?query=${searchParams}&tmp=64e8872f9efaf5.49506927`,
  //     );

  //     // console.log(resp.data.prod, 'resp.data.prod');
  //     const laptopObject = resp.data.prod.find(
  //       (obj) => obj.category_name === 'Laptops',
  //     );

  //     // console.log('laptopObject', laptopObject);
  //     // console.log('laptopObject', laptopObject);
  //     if (true) {
  //       console.log('Go to InIcecate');
  //       const fetchProductData: any = await axios.get(
  //         `https://live.icecat.biz/api?shopname=abhishek_targus&lang=en&content=&icecat_id=${laptopObject.product_id}&app_key=2c6R2xQUHRXveZ8KtsKP2GWngmXSBs41`,
  //       );

  //       // // // Check if attributesArray is a string and parse it if necessary
  //       // if (typeof req.body.attributesArray === 'string') {
  //       //   console.log(640);
  //       //   try {
  //       //     req.body.attributesArray = JSON.parse(req.body.attributesArray);
  //       //   } catch (error) {
  //       //     console.error('Failed to parse attributesArray:', error);
  //       //     // Handle the error appropriately, e.g., send a response or throw an error
  //       //   }
  //       // }

  //       // // If attributesArray is not an array, wrap it in an array
  //       // if (!Array.isArray(req.body.attributesArray)) {
  //       //   req.body.attributesArray = [req.body.attributesArray];
  //       //   // Parse the attributes array to convert the stringified objects to actual objects
  //       //   req.body.attributesArray = req.body.attributesArray.map((attribute) =>
  //       //     JSON.parse(attribute),
  //       //   );
  //       // }

  //       if (!Array.isArray(req.body.attributesArray)) {
  //         req.body.attributesArray = [req.body.attributesArray];
  //       }

  //       // Parse the attributes array to convert the stringified objects to actual objects if necessary
  //       req.body.attributesArray = req.body.attributesArray.map((attribute) => {
  //         return typeof attribute === 'string'
  //           ? JSON.parse(attribute)
  //           : attribute;
  //       });

  //       // // console.log('req.body.attributesArray', req.body.attributesArray);
  //       // const arrayOfObjects = req.body.attributesArray.map(
  //       //   (jsonString) => delete jsonString?.value && jsonString,
  //       // );

  //       // console.log('arrayOfObjects', arrayOfObjects);

  //       const modifiedAttributesArray = [...req.body.attributesArray]; // Create a copy to avoid modifying the original array

  //       // Loop through FeaturesGroups array
  //       for (const group of fetchProductData.data.data.FeaturesGroups) {
  //         // Loop through Features array of each group
  //         for (const feature of group.Features) {
  //           // Loop through attributesArray
  //           for (const attribute of modifiedAttributesArray) {
  //             // Check if the value in the Name object matches attributeName in attributesArray
  //             const attributeNameToCheck = attribute.icecatName
  //               ? attribute.icecatName
  //               : attribute.attributeName;

  //             if (feature.Feature.Name.Value === attributeNameToCheck) {
  //               if (attribute.attributeName === 'Display diagonal') {
  //                 // Regular expression to match any numeric value enclosed within parentheses
  //                 const regex = /\(([\d.]+)\"\)/;

  //                 const match = feature.PresentationValue.match(regex); // Using match to find the first occurrence

  //                 if (match && match.length > 1) {
  //                   attribute.value = match[1]; // Add the value you want
  //                 } else {
  //                   attribute.value = feature.PresentationValue; // Add the value you want
  //                 }
  //               } else {
  //                 if (feature.Type === 'y_n') {
  //                   if (feature.Value === 'Y') {
  //                     attribute.value = attribute.icecatName;
  //                   } else {
  //                     attribute.value = 'N/A';
  //                   }
  //                 } else {
  //                   // If there's a match, you can access the main object in FeaturesGroups
  //                   attribute.value = feature.PresentationValue; // Add the value you want
  //                   // Perform further actions if needed
  //                 }
  //               }
  //             }
  //           }
  //         }
  //       }
  //       return {
  //         productName: productName,
  //         modelNumber: fetchProductData.data.data.GeneralInfo.ProductName,
  //         model: partNumebr,
  //         description:
  //           fetchProductData.data.data.GeneralInfo.SummaryDescription
  //             .LongSummaryDescription,
  //         productImages: [fetchProductData.data.data.Image.HighPic],
  //         brand: fetchProductData.data.data.GeneralInfo.Brand,
  //         warranty:
  //           fetchProductData.data.data.GeneralInfo.Description.WarrantyInfo,
  //         subcategory: req.body.subcategory,
  //         category: req.body.category,
  //         regions: req.body.regions || [],
  //         attributes: modifiedAttributesArray,
  //         addProductFrom: 'I',
  //       };
  //     } else {
  //       return null;
  //     }
  //   } catch (error) {
  //     console.log(error);
  //     console.error(`Model Number: ${modelNumber}, Error:`, error.message);
  //   }
  // }

  async searchIceCatAPI(
    modelNumber,
    req,
    partNumebr,
    productName,
    modelNumberForIncludes,
  ) {
    const searchParams = encodeURIComponent(modelNumber);
    // console.log('searchParams', modelNumber);
    try {
      // console.log('searchParams', searchParams);
      const resp = await axios.get(
        `https://icecat.biz/search/rest/sug-two?query=${searchParams}&tmp=64e8872f9efaf5.49506927`,
      );

      // console.log(resp.data.prod, 'resp.data.prod');
      const laptopObject = resp.data.prod.find(
        (obj) => obj.category_name === 'Laptops',
      );

      // console.log('laptopObject', laptopObject);
      // console.log('laptopObject', laptopObject);
      if (
        laptopObject?.title.includes(modelNumber) ||
        laptopObject?.title.includes(partNumebr) ||
        laptopObject?.mpn.includes(partNumebr)
      ) {
        console.log('Go to InIcecate');
        const fetchProductData: any = await axios.get(
          `https://live.icecat.biz/api?shopname=abhishek_targus&lang=en&content=&icecat_id=${laptopObject.product_id}&app_key=2c6R2xQUHRXveZ8KtsKP2GWngmXSBs41`,
        );

        // // Check if attributesArray is a string and parse it if necessary
        if (typeof req.body.attributesArray === 'string') {
          // console.log(640);
          try {
            req.body.attributesArray = JSON.parse(req.body.attributesArray);
          } catch (error) {
            console.error('Failed to parse attributesArray:', error);
            // Handle the error appropriately, e.g., send a response or throw an error
          }
        }

        // // If attributesArray is not an array, wrap it in an array
        // if (!Array.isArray(req.body.attributesArray)) {
        //   req.body.attributesArray = [req.body.attributesArray];
        //   // Parse the attributes array to convert the stringified objects to actual objects
        //   req.body.attributesArray = req.body.attributesArray.map((attribute) =>
        //     JSON.parse(attribute),
        //   );
        // }

        if (!Array.isArray(req.body.attributesArray)) {
          req.body.attributesArray = [req.body.attributesArray];
        }
        // console.log('req.body.attributesArray', req.body.attributesArray);
        // // Parse the attributes array to convert the stringified objects to actual objects if necessary
        // req.body.attributesArray = req.body.attributesArray.map((attribute) => {
        //   return typeof attribute === 'string'
        //     ? JSON.parse(attribute)
        //     : attribute;
        // });

        // // console.log('req.body.attributesArray', req.body.attributesArray);
        const arrayOfObjects = req.body.attributesArray.map(
          (jsonString) => delete jsonString?.value && jsonString,
        );

        // console.log('arrayOfObjects', arrayOfObjects);

        const modifiedAttributesArray = [...arrayOfObjects]; // Create a copy to avoid modifying the original array
        // console.log('modifiedAttributesArray', modifiedAttributesArray);
        // Loop through FeaturesGroups array
        for (const group of fetchProductData.data.data.FeaturesGroups) {
          // Loop through Features array of each group
          for (const feature of group.Features) {
            // Loop through attributesArray
            for (const attribute of modifiedAttributesArray) {
              // Check if the value in the Name object matches attributeName in attributesArray
              const attributeNameToCheck = attribute.icecatName
                ? attribute.icecatName
                : attribute.attributeName;

              if (feature.Feature.Name.Value === attributeNameToCheck) {
                if (attribute.attributeName === 'Display diagonal') {
                  // Regular expression to match any numeric value enclosed within parentheses
                  const regex = /\(([\d.]+)\"\)/;

                  const match = feature.PresentationValue.match(regex); // Using match to find the first occurrence

                  if (match && match.length > 1) {
                    attribute.value = match[1]; // Add the value you want
                  } else {
                    attribute.value = feature.PresentationValue; // Add the value you want
                  }
                } else {
                  if (feature.Type === 'y_n') {
                    if (feature.Value === 'Y') {
                      attribute.value = attribute.icecatName;
                    } else {
                      attribute.value = 'N/A';
                    }
                  } else {
                    // If there's a match, you can access the main object in FeaturesGroups
                    attribute.value = feature.PresentationValue; // Add the value you want
                    // Perform further actions if needed
                  }
                }
              }
            }
          }
        }
        // console.log('modifiedAttributesArray', modifiedAttributesArray);
        return {
          productName: productName,
          modelNumber: fetchProductData.data.data.GeneralInfo.ProductName,
          model: partNumebr,
          description:
            fetchProductData.data.data.GeneralInfo.SummaryDescription
              .LongSummaryDescription,
          productImages: [fetchProductData.data.data.Image.HighPic],
          brand: fetchProductData.data.data.GeneralInfo.Brand,
          warranty:
            fetchProductData.data.data.GeneralInfo.Description.WarrantyInfo,
          subcategory: req.body.subcategory,
          category: req.body.category,
          regions: req.body.regions || [],
          attributes: modifiedAttributesArray,
          addProductFrom: 'I',
        };
      } else {
        return null;
      }
    } catch (error) {
      console.log(error);
      console.error(`Model Number: ${modelNumber}, Error:`, error.message);
    }
  }

  async findObject(mainArray) {
    try {
      for (const obj of mainArray) {
        if (
          obj.subCatName &&
          obj.subCatName.toLowerCase().includes('product information')
        ) {
          // Found the object with subCatName containing "product information"
          // Now, find the object in collectionData with title containing "product specification"
          const collectionData = obj.collectionData || [];
          const matchingObject = collectionData.find(
            (item) =>
              item.contentType && item.contentType === 'Product Specifications',
          );

          if (matchingObject) {
            // Found the desired object
            return matchingObject;
          }
        }
      }

      // Object not found
      return null;
    } catch (error) {
      console.error(`Error in findObject function: ${error.message}`);
      return null; // return null to continue with the loop
    }
  }

  async scrapingHP(searchparams: any) {
    const apiUrl = `https://support.hp.com/typeahead?q=${searchparams}&resultLimit=1&store=tmsstore&languageCode=en&filters=class:(pm_series_value%5E1.1%20OR%20pm_name_value%20OR%20pm_number_value)%20AND%20(hiddenproduct:no%20OR%20(%21_exists_:hiddenproduct))&printFields=tmspmseriesvalue,tmspmnamevalue,tmspmnumbervalue,class,productid,title,tmsnodedepth,seofriendlyname,navigationpath,shortestnavigationpath,childnodes,activewebsupportflag,historicalwebsupportflag,body,btoflag,description`;

    try {
      const response: any = await axios.get(apiUrl);

      if (response.data.matches.length > 0) {
        const newArray = response.data.matches.map((item) => ({
          main_picture: '',
          title: item.terms,
          name: item.name,
          product_id: item.productId,
          category_name: 'Laptops',
          url: '',
          mpn: '',
          source: 'hp',
          sourceType: 'manufacturer',
        }));

        return newArray;
      }

      return;
    } catch (error) {
      console.error(`Error calling HP API: ${error.message}`);
      return null; // return null to continue with the loop
    }
  }

  async scrapingHPForFile(searchparams: any) {
    try {
      const apiUrl = `https://support.hp.com/typeahead?q=${searchparams}&resultLimit=1&store=tmsstore&languageCode=en&filters=class:(pm_series_value%5E1.1%20OR%20pm_name_value%20OR%20pm_number_value)%20AND%20(hiddenproduct:no%20OR%20(%21_exists_:hiddenproduct))&printFields=tmspmseriesvalue,tmspmnamevalue,tmspmnumbervalue,class,productid,title,tmsnodedepth,seofriendlyname,navigationpath,shortestnavigationpath,childnodes,activewebsupportflag,historicalwebsupportflag,body,btoflag,description`;

      const response: any = await axios.get(apiUrl);

      const categoryDetailsUrl =
        'https://support.hp.com/wcc-services/pdp/category-details';
      const requestBody = {
        tmsId: '131042714310101113741111399313171310613834515',
        cc: 'us',
        lc: 'en',
        seriesOid: '',
        modelOid: response.data.matches[0].productId,
      };

      const responseOfCategory: any = await axios.post(
        categoryDetailsUrl,
        requestBody,
      );

      if (responseOfCategory.data.data.categoryList) {
        const result = await this.findObject(
          responseOfCategory.data.data.categoryList,
        );
        if (result) {
          const specificationsUrl =
            'https://support.hp.com/wcc-services/documents/content';
          const requestBodyForSpecifications = {
            cc: 'us',
            lc: 'en',
            documentId: result?.documentID || '',
          };
          const responseOfSpesification: any = await axios.post(
            specificationsUrl,
            requestBodyForSpecifications,
          );

          const htmlData = responseOfSpesification.data.data;

          // Load the HTML into Cheerio
          const $ = cheerio.load(htmlData);

          // Find the table row containing the "Power" label
          const powerRow = $('strong:contains("Power")').closest('tr');

          let powerValue;
          powerValue = powerRow.find('td:nth-child(2)').text().trim();

          if (!powerValue) {
            // Find the desired <tr> element based on the content of the first <td>
            const desiredTr = $('tr:contains("Power supply")');
            return (powerValue = desiredTr.find('.para').text());
          } else {
            return powerValue;
          }
        }
      }

      return null;
    } catch (error) {
      // console.error(`Error calling HP API: ${error.message}`);
      return null; // return null to continue with the loop
    }
  }

  async scrapingHPForFileForEMPR(searchparams: any) {
    try {
      const apiUrl = `https://store.emprgroup.com.au/ProductSearch.aspx?searchterm=${searchparams}
      `;

      const response: any = await axios.get(apiUrl);

      const html = response.data;

      const $ = cheerio.load(html);

      // Find the anchor tag within the table with id="found"
      const anchorTag = $('#found a');

      // Extract the href attribute
      const href = anchorTag.attr('href');

      if (href) {
        const apiUrl = `https://store.emprgroup.com.au/${href}
        `;
        const response: any = await axios.get(apiUrl);

        const html = response.data;

        // Load the HTML content using Cheerio
        const $ = cheerio.load(html);

        // Select the div element by its class
        const targetDiv = $('.PartDesc.desc-readmore');

        // Get the text content of the selected div
        const divText = targetDiv.text().trim();

        // Regular expression to match the number preceding "Watt"
        const regex = /(\d+)\s+Watt/g;

        // Match the number preceding "Watt"
        const match = divText.match(regex);

        if (match) {
          // Convert the strings to numbers
          const numericValues = match.map((watt) => parseInt(watt, 10));

          // Find the maximum value
          const maxValue = Math.max(...numericValues);

          // Extract the matched number
          const wattage = `${maxValue} Watt`;

          return wattage;
        } else {
          return null;
        }
      } else {
        return null;
      }
    } catch (error) {
      // console.error(`Error calling HP API: ${error.message}`);
      return null; // return null to continue with the loop
    }
  }

  async readAndProcessXLSX(file: any) {
    // Replace 'your_file.xlsx' with the path to your Excel file
    const workbook = XLSX.readFile(file.path);
    const sheetName = workbook.SheetNames[0]; // Assuming you want to read the first sheet

    // Get worksheet data as an array of objects
    const worksheetData = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

    const results = {}; // JSON object to store results

    let successfulCount = 0;
    let unsuccessfulCount = 0;

    for (let index = 0; index < Math.min(100, worksheetData.length); index++) {
      const notebook = worksheetData[index];
      const modelNumber = notebook['Model Number'];

      let result = await this.scrapingHPForFile(modelNumber);
      let message;
      if (result === null) {
        result = await this.scrapingHPForFileForEMPR(modelNumber);
        message =
          result === null
            ? `${modelNumber} : null`
            : `${modelNumber} : Get data from EMPR Australia : ` + result;
      } else {
        message =
          result === null
            ? `${modelNumber} : null`
            : `${modelNumber} : Get data from HP Supports : ` + result;
      }

      // console.log(index, '->', message);

      results[modelNumber] = result;
      if (result !== null) {
        successfulCount++;
      } else {
        unsuccessfulCount++;
      }
    }

    // console.log('Successful Scrapes:', successfulCount);
    // console.log('Unsuccessful Scrapes:', unsuccessfulCount);

    // Write the results to a JSON file
    const jsonResults = JSON.stringify(results, null, 2);
    fs.writeFileSync('output.json', jsonResults);
  }

  // async getProductIcecat(searchparams: string) {
  //   try {
  //     const [
  //       icecatData,
  //       // curlResponse,
  //       lenovoResponse,
  //       scrapingHPSearch,
  //       scrapingDellSearch,
  //       scrapingAsusSearch,
  //       scrapingAcerSearch,
  //       scrapingMicrosoftSearch,
  //       // scrapingHP,
  //     ] = await Promise.all([
  //       this.fetchIcecatData(searchparams),
  //       // this.executeCurlCommand(searchparams),
  //       this.scrapingHPSearch(searchparams),
  //       this.scrapingLenovoSearch(searchparams),
  //       this.scrapingDellSearch(searchparams),
  //       this.scrapingAsusSearch(searchparams),
  //       this.scrapingAcerSearch(searchparams),
  //       this.scrapingMicrosoftSearch(searchparams),
  //       // this.scrapingHP(searchparams),
  //     ]);

  //     const mainArray = icecatData.concat(
  //       // curlResponse,
  //       lenovoResponse,
  //       scrapingHPSearch,
  //       scrapingDellSearch,
  //       scrapingAsusSearch,
  //       scrapingAcerSearch,
  //       scrapingMicrosoftSearch,
  //     );

  //     return mainArray;
  //   } catch (error) {
  //     console.error(error);
  //   }
  // }

  async getProductIcecat(searchparams: string, brand: string) {
    try {
      const icecatData = await this.fetchIcecatData(searchparams, brand);
      let brandResponse: any;

      switch (brand.toLowerCase()) {
        case 'lenovo':
          brandResponse = await this.scrapingLenovoSearch(searchparams);
          break;
        case 'hp':
          brandResponse = await this.scrapingHP(searchparams);
          break;
        case 'dell':
          brandResponse = await this.scrapingDellSearch(searchparams);
          break;
        case 'asus':
          brandResponse = await this.scrapingAsusSearch(searchparams);
          break;
        case 'acer':
          brandResponse = await this.scrapingAcerSearch(searchparams);
          break;
        case 'microsoft':
          brandResponse = await this.scrapingMicrosoftSearch(searchparams);
          break;
        default:
          // Handle default case or throw an error for unsupported brands
          throw new Error(`Unsupported brand: ${brand}`);
      }

      let mainArray = [];
      if (brandResponse) {
        mainArray = icecatData.concat(brandResponse);
      } else {
        mainArray = icecatData;
      }

      // console.log(mainArray);
      return mainArray;
    } catch (error) {
      console.error(error);
      // Handle the error or rethrow it if necessary
      throw error;
    }
  }

  async getProductIcecatBulk(searchparams: string, brand: string) {
    try {
      let brandResponse: any;

      switch (brand.toLowerCase()) {
        case 'lenovo':
          brandResponse = await this.scrapingLenovoSearch(searchparams);
          break;
        case 'hp':
          brandResponse = await this.scrapingHP(searchparams);
          break;
        case 'dell':
          brandResponse = await this.scrapingDellSearch(searchparams);
          break;
        case 'asus':
          brandResponse = await this.scrapingAsusSearch(searchparams);
          break;
        case 'acer':
          brandResponse = await this.scrapingAcerSearch(searchparams);
          break;
        case 'microsoft':
          brandResponse = await this.scrapingMicrosoftSearch(searchparams);
          break;
        default:
          // Handle default case or throw an error for unsupported brands
          throw new Error(`Unsupported brand: ${brand}`);
      }

      const mainArray = brandResponse;

      return mainArray;
    } catch (error) {
      console.error(error);
      // Handle the error or rethrow it if necessary
      throw error;
    }
  }

  async getSearchUrlByScrap(req) {
    try {
      const url = req.body.searchUrl;
      // Launch a headless browser
      const browser = await puppeteer.launch({
        userDataDir: './puppeteer_data',
        headless: true,
        timeout: 120000,
      });

      // Create a new page
      const page = await browser.newPage();

      const desktopViewport = {
        width: 1920,
        height: 1080,
        isMobile: false,
        hasTouch: true,
      };
      await page.setViewport(desktopViewport);

      await page.goto(url, {
        // waitUntil: 'networkidle0',
      });

      await page.evaluate(async () => {
        const searchBoxes = document.querySelectorAll('input');
        const viewportHeight = 240;

        for (const searchBox of searchBoxes) {
          const { top } = searchBox.getBoundingClientRect();
          if (
            top >= 0 &&
            top <= viewportHeight &&
            searchBox.offsetWidth > 0 &&
            searchBox.offsetHeight > 0
          ) {
            searchBox.focus();
            searchBox.value = `targus123`;
            searchBox.click();
            // searchBox.click();
            // searchBox.value = `targus`;

            break;
          }
        }
      });

      await page.keyboard.press('Enter');
      // Wait for navigation to complete
      await page.waitForNavigation({ timeout: 60000 });

      const mainUrl = page.url();

      await browser.close();

      // Return a success message
      return mainUrl;
    } catch (error) {
      // Handle errors
      console.error('Error:', error);
      throw new Error(`Scraping failed: ${error.message}`);
    }
  }

  async scrapingHPPDF(req: any) {
    const apiUrl = 'https://h20195.www2.hp.com/v2/Library.aspx/SOLRSearch';

    const requestBody = {
      test: `${req.body.productName}`,
      hdnOffset: '0',
      sort: 'popular',
      facets: 'document_type#',
      curFacet: '',
      hierarchyFacetField: '',
      hierarchyFacetValue: '',
      hierarchySelectedName: '',
      seriesCheckedList: '',
      isRetired: 'false',
      uniqueRequestId: '62a699e221a64fd482ec06007b0d8be2',
      titleSearch: 'true',
      cc: 'us',
      lc: 'et',
      hierarchyLevelFacetValue: '',
      isRetiredHierarchyParentNode: 'false',
    };

    try {
      const response = await axios.post(apiUrl, requestBody);
      const data = JSON.parse(response.data.d);
      const url = data.Items[0].fullURL;
      return url;
    } catch (error) {
      throw new Error(`Error calling HP API: ${error.message}`);
    }
  }

  async getProducts(
    page: number,
    limit: number,
    sort: string,
    search: string,
    sortBy: string,
    status: string,
    category: string[],
    subcategory: string[],
    region: string[],
    brand: string[]
  ): Promise<any> {

    const skip = (page - 1) * limit;
    const filter: any = {
      deletedAt: null,
    };

    const sortOptions: any = { score: -1, displayName: 1 };
    /* const mustConditions: any[] = [{
      equals: {
        path: "deletedAt",
        value: null,
      },
    }]; */
    const mustConditions: any[] = [];

    if (sort) {
      sortOptions[sort] = sortBy === 'asc' ? -1 : 1;
    }


    const countPipeline: any[] = [];
    const aggregationPipeline = [];
    //return mustConditions;
    if (search) {
      const searchCompound: any = {
        compound: {
          must: [
            {
              text: {
                query: search,
                path: ["displayName"],
              },
            },
          ],
        },
      };

      // Add filterable fields to compound.must
      if (status) {
        searchCompound.compound.must.push({
          equals: { path: "status", value: status },
        });
      }
      if (category && category.length > 0) {
        searchCompound.compound.must.push({
          in: { path: "category", value: category },
        });
      }
      if (subcategory && subcategory.length > 0) {
        searchCompound.compound.must.push({
          in: { path: "subcategory", value: subcategory.map((r) => new Types.ObjectId(r)) },
        });
      }
      if (region && region.length > 0) {
        searchCompound.compound.must.push({
          in: { path: "regions", value: region.map((r) => new Types.ObjectId(r)) },
        });
      }
      if (brand && brand.length > 0) {
        searchCompound.compound.must.push({
          in: { path: "brand", value: brand },
        });
      }

      aggregationPipeline.push({ $search: { index: "default", ...searchCompound } });
      countPipeline.push({ $searchMeta: { index: "default", count: { type: "total" }, ...searchCompound } });
    } else {
      countPipeline.push(
        { $match: filter },
        { $count: "totalCount" }
      );
    }

    let searchQuery: any = null;
    if (search) {

      if (brand && brand.length == 0) {
        let searchTerms = search.trim().split(/\s+/).filter(term => term.length > 0);
        const matchedBrand = await this.findBrandByKeyword(search);

        if (matchedBrand) {
          filter['brand'] = matchedBrand;
        }
      }

      mustConditions.push({
        text: {
          query: search,
          path: ["displayName"],
        },
      });
    }

    if (status) {
      filter['status'] = { $eq: status };
      mustConditions.push({
        text: {
          path: "status",
          query: status,
        },
      });
    }

    // Apply subcategory filter
    if (subcategory && subcategory.length > 0) {
      const subcategoryToSearch = [
        ...subcategory.map((r) => new Types.ObjectId(r))
      ];
      filter['subcategory'] = { $in: subcategoryToSearch };
      mustConditions.push({
        in: {
          path: "subcategory",
          value: subcategoryToSearch,
        },
      });
    }

    // Apply subcategory filter
    if (category && category.length > 0) {
      filter['category'] = { $in: category };
      mustConditions.push({
        in: {
          path: "category",
          value: category,
        },
      });
    }

    // region  filter
    if (region && region.length > 0) {
      try {
        const regionsObjectIds = [];

        for (const r of region) {
          try {
            if (r && r.trim()) {
              const regionId = new Types.ObjectId(r.trim());
              regionsObjectIds.push(regionId);
            }
          } catch (err) {
            console.error(`Invalid region ID format: ${r}`, err);
          }
        }

        if (regionsObjectIds.length > 0) {

          filter['regions'] = { $in: regionsObjectIds };
          if (mustConditions && mustConditions.length > 0) {

            const regionCondition = {
              compound: {
                should: regionsObjectIds.map(regionId => ({
                  equals: {
                    path: "regions",
                    value: new Types.ObjectId(regionId)
                  }
                })),
                minimumShouldMatch: 1
              }
            };

            mustConditions.push(regionCondition);
          }
        }
      } catch (error) {
        console.error('Error processing region filter:', error);
      }
    }

    if (brand && brand.length > 0) {
      mustConditions.push({
        in: {
          path: "brand",
          value: brand,
        },
      });
    }

    let limitVal = Number(limit) || 10;


    /* const aggregationPipeline: any[] = [];
    if (search) {
      aggregationPipeline.push({
        $search: {
          index: "default",
          text: {
            query: search,
            path: ["displayName"], // The fields you want to search in
          },
        }
      });
    }*/

    aggregationPipeline.push(
      //{ $match: filter }, // apply filter
      {
        $lookup: {
          from: 'regions', // collection name in MongoDB
          localField: 'regions',
          foreignField: '_id',
          as: 'regions',
        },
      },
      {
        $lookup: {
          from: 'subcategories', // assuming your subcategory collection name is 'subcategories'
          localField: 'subcategory',
          foreignField: '_id',
          as: 'subcategory',
        },
      },
      {
        $unwind: {
          path: '$subcategory',
          preserveNullAndEmptyArrays: true, // keep documents even if no subcategory
        },
      },
      {
        $lookup: {
          from: 'categories', // assuming your category collection name is 'categories'
          localField: 'category',
          foreignField: '_id',
          as: 'category',
        },
      },
      {
        $project: {
          _id: 1,
          model: 1,
          modelNumber: 1,
          attributes: 1,
          productImages: 1,
          productName: 1,
          description: 1,
          sku: 1,
          displayName: 1,
          brand: 1,
          status: 1,
          createdAt: 1,
          updatedAt: 1,
          isMasterchild: 1,
          score: { $meta: "searchScore" },
          regions: {
            _id: 1,
            regionName: 1
          },
          category: {
            _id: 1,
            categoryName: 1
          },
          subcategory: {
            _id: 1,
            subcategoryName: 1
          },
        },
      },
      { $skip: skip },
      { $limit: limitVal },
      { $sort: sortOptions },
    );



    /* const countPipeline: any[] = [];
   
    if (search) {
      countPipeline.push({
        $search: {
          index: "default",
          text: {
            query: search,
            path: ["displayName", "modelNumber" , "model"],
          },
        },
      });
    }

    
    countPipeline.push(
      { $match: filter },
      { $count: "totalCount" }
    ); */


    //return countPipeline;
    // console.log(countPipeline, "countPipeline");
    const [products, totalCountResult] = await Promise.all([
      this.productModel.aggregate(aggregationPipeline).exec(),
      this.productModel.aggregate(countPipeline).exec(),
    ]);
    // console.log(totalCountResult, "totalCountResult");
    let totalCount = 0;
    if (search) {
      totalCount = totalCountResult[0]?.count?.total || 0;
    } else {
      totalCount = totalCountResult[0]?.totalCount || 0;
    }


    const data = products.map((product: any) => {
      const formattedCreatedAt = formatDate(product.createdAt);
      const formattedUpdatedAt = formatDate(product.updatedAt);
      const productImagesURL = product.productImages;
      // const transformedAttributes = {};
      // for (const [key, value] of product.attributes.entries()) {
      //   transformedAttributes[key] = value;
      // }

      return {
        ...product,
        productImagesURL: productImagesURL,
        createdAt: formattedCreatedAt,
        updatedAt: formattedUpdatedAt,
      };
    });
    // console.log(data, "data")

    return { data, totalCount };
  }

 

  async getProductsTest(
    page: number,
    limit: number,
    sort: string,
    search: string,
    sortBy: string,
    status: string,
    category: string[],
    subcategory: string[],
    region: string[],
    brand: string[]
  ): Promise<any> {

    const skip = (page - 1) * limit;
    let limitVal = Number(limit) || 10;
    const sortOptions: any = { score: -1, displayName: 1 };
    const mustConditions: any[] = [];

    if (sort) {
      sortOptions[sort] = sortBy === 'asc' ? -1 : 1;
    }

    const filter: any = {
      deletedAt: null,
    };

    function escapeRegex(str: string): string {
      return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    // Check if search term is a valid ObjectId
    let isObjectIdSearch = false;
    let searchObjectId = null;
    
    if (search && search.trim()) {
      const trimmedSearch = search.trim();
      // Check if the search term matches ObjectId pattern (24 hex characters)
      if (/^[0-9a-fA-F]{24}$/.test(trimmedSearch)) {
        try {
          searchObjectId = new Types.ObjectId(trimmedSearch);
          isObjectIdSearch = true;
          console.log('Searching by Product ID:', searchObjectId);
        } catch (error) {
          console.log('Invalid ObjectId format, treating as text search');
          isObjectIdSearch = false;
        }
      }
    }

    // Split search terms for multi-word matching
   let searchTerms = search ? search.trim().split(/\s+/).filter(term => term.length > 0).map(term => escapeRegex(term)) : [];
    const hasMultipleWords = searchTerms.length > 1;

    if (search) {

      if (brand && brand.length == 0) {
        const matchedBrand = await this.findBrandByKeyword(search);

        if (matchedBrand) {
          filter['brand'] = matchedBrand;
        }
      }
    }
    
    if (status) filter.status = { $eq: status };
    if (category && category.length > 0) filter.category = { $in: category };
    if (subcategory && subcategory.length > 0) filter.subcategory = { $in: subcategory.map((r) => new Types.ObjectId(r)) };
    if (region && region.length > 0) filter.regions = { $in: region.map((r) => new Types.ObjectId(r)) };
    if (brand && brand.length > 0) filter.brand = { $in: brand };

    const countPipeline: any[] = [];
    const aggregationPipeline = [];
    //return mustConditions;
    if (search) {
      // If searching by ObjectId, use direct match
      if (isObjectIdSearch && searchObjectId) {
        // Direct match by _id
        filter._id = searchObjectId;
        
        aggregationPipeline.push({ $match: filter });
        countPipeline.push(
          { $match: filter },
          { $count: "totalCount" }
        );
      } else {
        // Text search using Atlas Search
        const searchCompound: any = {
          compound: {
            should: [
              {
                text: {
                  query: search,
                  path: "displayName",
                  score: { boost: { value: 5 } } 
                }
              },
              {
                wildcard: {
                  query: `*${search}*`,
                  path: "displayName",
                  allowAnalyzedField: true,
                  score: { boost: { value: 7 } }
                }
              },
            ],
            must: [],
            filter: [
              {
                equals: {
                  path: "deletedAt",
                  value: null,
                }
              }
            ]
          },
        };

      // Add individual word searches for better multi-word matching
      if (hasMultipleWords) {
        searchTerms.forEach(term => {
          searchCompound.compound.should.push({
            wildcard: {
              query: `*${term}*`,
              path: "displayName",
              allowAnalyzedField: true,
              score: { boost: { value: 3 } }
            }
          });
        });
      }

      // Add filterable fields to compound.must
      if (status) {
        searchCompound.compound.must.push({
          text: { path: "status", query: status },
        });
      }
      if (category && category.length > 0) {
        searchCompound.compound.must.push({
          in: { path: "category", value: category },
        });
      }
      if (subcategory && subcategory.length > 0) {
        searchCompound.compound.must.push({
          in: { path: "subcategory", value: subcategory.map((r) => new Types.ObjectId(r)) },
        });
      }
      if (region && region.length > 0) {
        searchCompound.compound.must.push({
          in: { path: "regions", value: region.map((r) => new Types.ObjectId(r)) },
        });
      }
      if (brand && brand.length > 0) {
        searchCompound.compound.must.push({
          text: { path: "brand", query: brand },
        });
      }

        aggregationPipeline.push({ $search: { index: "default", ...searchCompound } });
        countPipeline.push({ $searchMeta: { index: "default", count: { type: "lowerBound" }, ...searchCompound } });
      }
    } else {

      aggregationPipeline.push({ $match: filter });
      countPipeline.push(
        { $match: filter },
        { $count: "totalCount" }
      );
    }
    
    // Add matched words count calculation for sorting (only for text search, not ID search)
    if (search && searchTerms.length > 0 && !isObjectIdSearch) {
      aggregationPipeline.push({
        $addFields: {
          // Calculate how many search terms are present in displayName
          matchedWordsCount: {
            $size: {
              $filter: {
                input: searchTerms,
                as: "term",
                cond: {
                  $regexMatch: {
                    input: { $toLower: "$displayName" },
                    regex: { $toLower: "$$term" },
                    options: "i"
                  }
                }
              }
            }
          },
          // Add displayName length for sorting
          displayNameLength: { $strLenCP: "$displayName" }
        }
      });
    }

    aggregationPipeline.push(
      //{ $match: filter }, // apply filter
      {
        $lookup: {
          from: 'regions', // collection name in MongoDB
          localField: 'regions',
          foreignField: '_id',
          as: 'regions',
        },
      },
      {
        $lookup: {
          from: 'subcategories', // assuming your subcategory collection name is 'subcategories'
          localField: 'subcategory',
          foreignField: '_id',
          as: 'subcategory',
        },
      },
      {
        $unwind: {
          path: '$subcategory',
          preserveNullAndEmptyArrays: true, // keep documents even if no subcategory
        },
      },
      {
        $lookup: {
          from: 'categories', // assuming your category collection name is 'categories'
          localField: 'category',
          foreignField: '_id',
          as: 'category',
        },
      },
      {
        $lookup: {
          from: 'masters', 
          let: { productId: { $toString: "$_id" } },
          pipeline: [
            {
              $match: {
                $expr: {
                  $eq: ["$masterModel.id", "$$productId"]
                }
              }
            }
          ],
          as: 'masterData',
        },
      }
    );

    // Project fields - conditionally include score and sorting fields
    const projectStage: any = {
      _id: 1,
      model: 1,
      modelNumber: 1,
      attributes: 1,
      productImages: 1,
      productName: 1,
      description: 1,
      sku: 1,
      displayName: 1,
      brand: 1,
      status: 1,
      createdAt: 1,
      updatedAt: 1,
      isMasterchild: 1,
      Master: { $gt: [{ $size: "$masterData" }, 0] },
      regions: {
        _id: 1,
        regionName: 1
      },
      category: {
        _id: 1,
        categoryName: 1
      },
      subcategory: {
        _id: 1,
        subcategoryName: 1
      }
    };

    // Add score field only if not searching by ObjectId
    if (search && !isObjectIdSearch) {
      projectStage.score = { $meta: "searchScore" };
      projectStage.matchedWordsCount = 1;
      projectStage.displayNameLength = 1;
    } else if (isObjectIdSearch) {
      // For ObjectId search, set a constant score
      projectStage.score = { $literal: 1 };
    }

    aggregationPipeline.push(
      { $project: projectStage },
      { $skip: skip },
      { $limit: limitVal }
    );

    // Apply sorting based on search type
    if (search && searchTerms.length > 0 && !isObjectIdSearch) {
      // Sort by: 1) Number of matched words (desc), 2) Length (asc - shortest first), 3) Search score (desc)
      aggregationPipeline.push({ $sort: { matchedWordsCount: -1, displayNameLength: 1, score: -1 } });
    } else {
      aggregationPipeline.push({ $sort: sortOptions });
    }

    //return countPipeline;
    const [products, totalCountResult] = await Promise.all([
      this.productModel.aggregate(aggregationPipeline).exec(),
      this.productModel.aggregate(countPipeline).exec(),
    ]);
    // console.log(totalCountResult, "totalCountResult");
    let totalCount = 0;
    if (search && isObjectIdSearch) {
      // For ObjectId search, count is from totalCountResult
      totalCount = totalCountResult[0]?.totalCount || 0;
    } else if (search) {
      // For text search, use searchMeta count
      totalCount = totalCountResult[0]?.count?.lowerBound || 0;
    } else {
      totalCount = totalCountResult[0]?.totalCount || 0;
    }

    const data = products.map((product: any) => {
      const formattedCreatedAt = formatDate(product.createdAt);
      const formattedUpdatedAt = formatDate(product.updatedAt);
      const productImagesURL = product.productImages;

      return {
        ...product,
        productImagesURL: productImagesURL,
        createdAt: formattedCreatedAt,
        updatedAt: formattedUpdatedAt,
      };
    });

    return { data, totalCount };
  }

  async deleteProduct(id: string): Promise<any> {
    const product: any = await this.productModel.findById(id);

    if (!product) {
      throw new HttpException('product not found', HttpStatus.OK);
    }

    if (product.deletedAt !== null) {
      throw new HttpException('product already deleted', HttpStatus.OK);
    }

    await this.mastersModel.updateMany(
    { 'masterModel.id': id },
    { 
      $unset: { 'masterModel.id': "" },
      $set: { MasterDeleted: true }
    }
  );
    const deletedAt = new Date();
    await this.productModel.findByIdAndUpdate(id, { deletedAt });
    return;
  }

  async getProductById(id: string): Promise<any> {
    const product: any = await this.productModel
      .findById(id)
      .populate('regions')
      .populate({
        path: 'category',
        populate: {
          path: 'subcategory',
          model: 'subcategory',
          populate: {
            path: 'supportedAttributes',
            model: 'Attribute',
            populate: {
              path: 'supportedUnits',
              model: 'Unit',
            },
          },
        },
      })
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
      });
    if (!product || (product && product.deletedAt !== null)) {
      throw new HttpException('product not found', HttpStatus.OK);
    }

    // Generate the image URLs for each product
    const productImagesURL = product.productImages;

    // const transformedAttributes = {};
    // for (const [key, value] of product.attributes.entries()) {
    //   transformedAttributes[key] = value;
    // }

    // Create a modified result object with the image URLs
    const result = {
      ...product.toObject(),
      productImagesURL: productImagesURL,
      // attributes: transformedAttributes,
    };

    return result;
  }

  // async updateProductById(
  //   id: string,
  //   updateProductDto: any,
  // ): Promise<ProductDocument> {
  //   const translate = new Translate({
  //     key: process.env.GOOGLE_TRANSLATION_KEY,
  //   });
  //   const product: any = await this.productModel.findById(id).exec();
  //   // console.log(product , "product")
  //   // console.log(updateProductDto, "updateProductDto")

  //   if (!product || (product && product.deletedAt !== null)) {
  //     throw new HttpException('Product not found', HttpStatus.OK);
  //   }

  // let masterIds = [];
  // let shouldSendEmail = false;

  //   if (product.isMasterchild === true) {

  //     const masters = await this.mastersModel.find({
  //       'ProductInfo': { $in: [id] }
  //     });

  //   if (masters && masters.length > 0) {
  //     masterIds = masters.map(master => master._id.toString());
  //     product.isPartOfMaster = true;
  //     shouldSendEmail = true; // Email bhejni hai
  //   }
  // }
  //  // if (!updateProductDto.status) {
  //   //   console.log("check ")
  //   //   const translations = [];

  //   //   const allLanguages = await this.languageModel
  //   //     .find({ deletedAt: null, isSelected: true })
  //   //     .select('languageCode languageName _id')
  //   //     .lean();

  //   //   try {

  //   //     await Promise.all(
  //   //       allLanguages.map(async ({ languageName, languageCode, _id }) => {
  //   //         // const [productNameTranslation, descriptionTranslation] =
  //   //         const [productNameTranslation] =
  //   //           await Promise.all([
  //   //             translate.translate(updateProductDto.productName, languageCode),
  //   //             // translate.translate(updateProductDto.description, languageCode),
  //   //           ]);
  //   //         translations.push({
  //   //           languageName: languageName,
  //   //           value: [
  //   //             {
  //   //               productName: productNameTranslation[0],
  //   //             },
  //   //             // {
  //   //             //   description: descriptionTranslation[0],
  //   //             // },
  //   //           ],
  //   //           languageId: _id,
  //   //         });
  //   //       }),
  //   //     );
  //   //   } catch (error) { }

  //   //   updateProductDto.translations = translations;
  //   // }

  //   // Check if displayName has actually changed
  //   // Check if displayName has actually changed

  //   const isDisplayNameChanged = updateProductDto.displayName &&
  //     updateProductDto.displayName !== product.displayName;

  //   if (isDisplayNameChanged) {
  //     // console.log("DisplayName changed, running translation process");
  //     const translations = [];

  //     // Check if we have text to translate
  //     const textToTranslate = updateProductDto.productName || updateProductDto.displayName || product.productName;

  //     if (textToTranslate) {
  //       const allLanguages = await this.languageModel
  //         .find({ deletedAt: null, isSelected: true })
  //         .select('languageCode languageName _id')
  //         .lean();

  //       try {
  //         await Promise.all(
  //           allLanguages.map(async ({ languageName, languageCode, _id }) => {
  //             const [productNameTranslation] =
  //               await Promise.all([
  //                 translate.translate(textToTranslate, languageCode),
  //               ]);
  //             translations.push({
  //               languageName: languageName,
  //               value: [
  //                 {
  //                   productName: productNameTranslation[0],
  //                 },
  //               ],
  //               languageId: _id,
  //             });
  //           }),
  //         );
  //       } catch (error) {
  //         console.error("Translation error:", error);
  //       }

  //       updateProductDto.translations = translations;
  //     }
  //   }

  //   const { modelNumber, productName, ...updateData } = updateProductDto;


  //   let hasChanges = false;
  //   const productAttributes = Array.isArray(product.attributes) ? product.attributes : [];
  //   const updateAttributes = Array.isArray(updateProductDto.attributes) ? updateProductDto.attributes : [];

  //   // Create maps for easier lookup by attributeName
  //   const productAttrMap = new Map(productAttributes.map(attr => [attr.attributeName, attr.value]));
  //   const updateAttrMap = new Map(updateAttributes.map(attr => [attr.attributeName, attr.value]));

  //   // Check if both maps have the same keys and values
  //   if (productAttrMap.size !== updateAttrMap.size) {
  //     hasChanges = true;
  //   } else {
  //     for (const [attrName, attrValue] of updateAttrMap) {
  //       if (!productAttrMap.has(attrName) || JSON.stringify(productAttrMap.get(attrName)) !== JSON.stringify(attrValue)) {
  //         hasChanges = true;
  //         break;
  //       }
  //     }
  //   }

  //   //if (hasChanges) {
  //   Object.assign(product, updateData);
  //   product.isMasterchild = false;

  //   //displayName
  //   if (!updateProductDto.displayName) {
  //     let displayNameArr = [];
  //     if (product.icecat_product_name && product.manufacturerPartNumber) {
  //       if (product.brand) displayNameArr.push(product.brand);
  //       if (product.product_family) displayNameArr.push(product.product_family);
  //       displayNameArr.push(product.icecat_product_name);
  //       displayNameArr.push(`(${product.manufacturerPartNumber})`);
  //     } else {
  //       if (product.productName) displayNameArr.push(product.productName);
  //       if (product.modelNumber) displayNameArr.push(`(${product.modelNumber})`);
  //     }
  //     product.displayName = displayNameArr.join(' ');
  //   } else {
  //     product.displayName = updateProductDto.displayName;
  //   }

  //   let modelNumberText = product.manufacturerPartNumber || product.modelNumber;
  //   product.familyName = product.displayName.replace(product.brand, '').replace('('+modelNumberText+')', '').trim();

  //   await product.save();

  //   // If masterIds exist and there are changes, add product ID to removedproduct array
  //   if (masterIds.length > 0) {
  //     // console.log('Product has changes and is part of masters:', masterIds);

  //     // Update each master to add product ID to removedproduct array
  //     await Promise.all(
  //       masterIds.map(async (masterId) => {
  //         await this.mastersModel.findByIdAndUpdate(
  //           masterId,
  //           {
  //             $addToSet: { removedproduct: id }, // Add product ID to removedproduct array
  //             $pull: { ProductInfo: id }
  //           },
  //           { new: true }
  //         );
  //       })
  //     );

  //   // Send email notification
  //   if (shouldSendEmail) {
  //     const productName = product.displayName || product.productName || 'Unknown Product';
      
  //     // Email service call karo (async, but don't wait for it)
  //     this.emailService.sendProductUpdateNotification(id, productName, masterIds)
  //       .catch(error => {
  //         console.error('Email notification failed:', error);
  //       });
      
  //     console.log('Product ID added to removedproduct array in masters due to changes:', masterIds);
  //   }
  // }

  // // Set product images URL
  // product.productImagesURL = product.productImages;

  //   return product;
  // }

 async updateProductById(
    id: string,
    updateProductDto: any,
  ): Promise<ProductDocument> {
    const translate = new Translate({
      key: process.env.GOOGLE_TRANSLATION_KEY,
    });
    const product: any = await this.productModel.findById(id).exec();
    // console.log(product , "product")
    // console.log(updateProductDto, "updateProductDto")

    if (!product || (product && product.deletedAt !== null)) {
      throw new HttpException('Product not found', HttpStatus.OK);
    }

  let masterIds = [];
  let shouldSendEmail = false;

    if (product.isMasterchild === true) {

      const masters = await this.mastersModel.find({
        'ProductInfo': { $in: [id] }
      });

    if (masters && masters.length > 0) {
      masterIds = masters.map(master => master._id.toString());
      product.isPartOfMaster = true;
      shouldSendEmail = true; // Email bhejni hai
    }
  }
   // if (!updateProductDto.status) {
    //   console.log("check ")
    //   const translations = [];

    //   const allLanguages = await this.languageModel
    //     .find({ deletedAt: null, isSelected: true })
    //     .select('languageCode languageName _id')
    //     .lean();

    //   try {

    //     await Promise.all(
    //       allLanguages.map(async ({ languageName, languageCode, _id }) => {
    //         // const [productNameTranslation, descriptionTranslation] =
    //         const [productNameTranslation] =
    //           await Promise.all([
    //             translate.translate(updateProductDto.productName, languageCode),
    //             // translate.translate(updateProductDto.description, languageCode),
    //           ]);
    //         translations.push({
    //           languageName: languageName,
    //           value: [
    //             {
    //               productName: productNameTranslation[0],
    //             },
    //             // {
    //             //   description: descriptionTranslation[0],
    //             // },
    //           ],
    //           languageId: _id,
    //         });
    //       }),
    //     );
    //   } catch (error) { }

    //   updateProductDto.translations = translations;
    // }

    // Check if displayName has actually changed
    // Check if displayName has actually changed

    const isDisplayNameChanged = updateProductDto.displayName &&
      updateProductDto.displayName !== product.displayName;

    // Check if productName has changed (before destructuring)
    const isProductNameChanged = updateProductDto.productName &&
      updateProductDto.productName !== product.productName;

    // Translation logic for displayName changes
    if (isDisplayNameChanged) {
      // console.log("DisplayName changed, running translation process");
      const translations = [];

      // Check if we have text to translate
      const textToTranslate = updateProductDto.productName || updateProductDto.displayName || product.productName;

      if (textToTranslate) {
        const allLanguages = await this.languageModel
          .find({ deletedAt: null, isSelected: true })
          .select('languageCode languageName _id')
          .lean();

        try {
          await Promise.all(
            allLanguages.map(async ({ languageName, languageCode, _id }) => {
              const [productNameTranslation] =
                await Promise.all([
                  translate.translate(textToTranslate, languageCode),
                ]);
              translations.push({
                languageName: languageName,
                value: [
                  {
                    productName: productNameTranslation[0],
                  },
                ],
                languageId: _id,
              });
            }),
          );
        } catch (error) {
          console.error("Translation error:", error);
        }

        updateProductDto.translations = translations;
      }
    }

    const { modelNumber, productName, ...updateData } = updateProductDto;


    let hasChanges = false;
    const productAttributes = Array.isArray(product.attributes) ? product.attributes : [];
    const updateAttributes = Array.isArray(updateProductDto.attributes) ? updateProductDto.attributes : [];

    // Create maps for easier lookup by attributeName
    const productAttrMap = new Map(productAttributes.map(attr => [attr.attributeName, attr.value]));
    const updateAttrMap = new Map(updateAttributes.map(attr => [attr.attributeName, attr.value]));

    // Check if both maps have the same keys and values
    if (productAttrMap.size !== updateAttrMap.size) {
      hasChanges = true;
    } else {
      for (const [attrName, attrValue] of updateAttrMap) {
        if (!productAttrMap.has(attrName) || JSON.stringify(productAttrMap.get(attrName)) !== JSON.stringify(attrValue)) {
          hasChanges = true;
          break;
        }
      }
    }

    // Store original isMasterchild value
    const originalIsMasterchild = product.isMasterchild;

    // Always update the product with new data
    Object.assign(product, updateData);

    // Generate displayName (this should always run)
    if (!updateProductDto.displayName) {
      let displayNameArr = [];
      if (product.icecat_product_name && product.manufacturerPartNumber) {
        if (product.brand) displayNameArr.push(product.brand);
        if (product.product_family) displayNameArr.push(product.product_family);
        displayNameArr.push(product.icecat_product_name);
        displayNameArr.push(`(${product.manufacturerPartNumber})`);
      } else {
        if (product.productName) displayNameArr.push(product.productName);
        if (product.modelNumber) displayNameArr.push(`(${product.modelNumber})`);
      }
      product.displayName = displayNameArr.join(' ');
    } else {
      product.displayName = updateProductDto.displayName;
    }

    let modelNumberText = product.manufacturerPartNumber || product.modelNumber;
    product.familyName = product.displayName.replace(product.brand, '').replace('('+modelNumberText+')', '').trim();

    // Check if there are significant changes that should affect master relationship
    const hasSignificantChanges = hasChanges || isDisplayNameChanged || isProductNameChanged;

    if (hasSignificantChanges && masterIds.length > 0) {
      console.log('Product has significant changes and is part of masters:', masterIds);

      // Only now set isMasterchild to false
      product.isMasterchild = false;

      // Update each master to add product ID to removedproduct array
      await Promise.all(
        masterIds.map(async (masterId) => {
          await this.mastersModel.findByIdAndUpdate(
            masterId,
            {
              $addToSet: { removedproduct: id }, // Add product ID to removedproduct array
              $pull: { ProductInfo: id }
            },
            { new: true }
          );
        })
      );

      // Send email notification
      if (shouldSendEmail) {
        const productName = product.displayName || product.productName || 'Unknown Product';
        
        this.emailService.sendProductUpdateNotification(id, productName, masterIds)
          .catch(error => {
            console.error('Email notification failed:', error);
          });
        
        console.log('Product ID added to removedproduct array in masters due to changes:', masterIds);
      }
    } else {
      // If no significant changes, preserve the original isMasterchild value
      product.isMasterchild = originalIsMasterchild;
    }

    await product.save();
    product.productImagesURL = product.productImages;

    return product;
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

  async productImageUpload(id: string, productImage: any) {
    const uploadPromises: Promise<string>[] = [];

    for (const myfile of productImage) {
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

    if (id !== undefined) {
      // Uncomment and modify this part to update the database with the new URLs
      await this.productModel.findByIdAndUpdate(
        id,
        {
          $push: { productImages: uploadedUrls },
        },
        { new: true },
      );
    }

    return {
      productImages: uploadedUrls,
      productImagesURL: uploadedUrls,
    };
  }

  getBlobNameFromUrl(blobUrl: string) {
    const urlParts = blobUrl.split('/')[4];
    return urlParts;
  }

  async deleteImages(id: string, imageId: string) {
    const blobName = this.getBlobNameFromUrl(imageId);
    const blockBlobClient = this.getBlobClient(blobName);
    let productsData: any;
    try {
      await blockBlobClient.delete();

      productsData = await this.productModel
        .findByIdAndUpdate(
          id,
          {
            $pull: { productImages: imageId },
          },
          { new: true },
        )
        .select('productImages')
        .lean();
    } catch (error) {
      console.error(`Error deleting blob "${blobName}": ${error.message}`);
      throw error;
    }

    return {
      productImages: productsData.productImages,
      productImagesURL: productsData.productImages,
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

  async getMapping(
    productId: any,
    regionId: any,
    retailerId: any,
    page: any,
    pageSize: any,
    subcategory: string[],
  ): Promise<any> {
    // Convert the string array to an array of mongoose.Types.ObjectId
    const objectIdSubCategoryArray = subcategory.map(
      (str) => new mongoose.Types.ObjectId(str),
    );

    const query: any = {
      commonCompatibility: { $ne: [] },
      deletedAt: null,
      regions: { $in: [new mongoose.Types.ObjectId(regionId)] },
    };

    if (objectIdSubCategoryArray.length > 0) {
      query.subcategory = { $in: objectIdSubCategoryArray };
    }

    let retailerData;
    if (retailerId !== undefined) {
      retailerData = await this.retailerModel.findById(retailerId);
    }
    // Additional custom validation logic here
    if (productId == undefined || regionId == undefined) {
      throw new HttpException(
        'Both productId and regionId are compulsory and cannot be null or undefined',
        HttpStatus.BAD_REQUEST,
      );
    }

    if (
      productId !== undefined &&
      regionId !== undefined &&
      retailerId !== undefined
    ) {
      if (regionId.toString() !== retailerData.retailerRegion.toString()) {
        throw new HttpException(
          'Retailer with this region not found',
          HttpStatus.BAD_REQUEST,
        );
      }
    }

    const isObjectId = Types.ObjectId.isValid(productId);

    let matchCondition;

    if (isObjectId) {
      const objectId = new Types.ObjectId(productId);
      matchCondition = { _id: objectId };
    } else {
      matchCondition = { productName: productId };
    }

    const ProductData = await this.productModel.findOne(matchCondition).lean();
    let result;

    const pipeline: any[] = [
      {
        $match: matchCondition,
      },
      {
        $lookup: {
          from: 'subcategories',
          localField: 'subcategory',
          foreignField: '_id',
          as: 'subcategory',
        },
      },
      {
        $unwind: '$subcategory',
      },
      {
        $addFields: {
          productAttributes: '$attributes',
          productCompatibility: '$subcategory.compatibility',
        },
      },
      {
        $lookup: {
          from: 'accessories',
          let: {
            productAttributes: '$productAttributes',
            productCompatibility: '$productCompatibility',
          },
          pipeline: [
            {
              $lookup: {
                from: 'subcategories',
                localField: 'subcategory',
                foreignField: '_id',
                as: 'accessorySubcategory',
              },
            },
            {
              $unwind: '$accessorySubcategory',
            },
            {
              $addFields: {
                accessoryCompatibility: '$accessorySubcategory.compatibility',
              },
            },
            {
              $addFields: {
                commonCompatibility: {
                  $setIntersection: [
                    '$accessoryCompatibility',
                    '$$productCompatibility',
                  ],
                },
              },
            },
            {
              $match: query,
            },
            {
              $addFields: {
                matchedAttributes: {
                  $filter: {
                    input: '$attributes',
                    as: 'attr',
                    cond: {
                      $and: [
                        {
                          $in: ['$$attr.attributeName', '$commonCompatibility'],
                        },
                        {
                          $in: [
                            '$$attr.value',
                            {
                              $map: {
                                input: {
                                  $filter: {
                                    input: '$$productAttributes',
                                    as: 'prodAttr',
                                    cond: {
                                      $eq: [
                                        '$$prodAttr.attributeName',
                                        '$$attr.attributeName',
                                      ],
                                    },
                                  },
                                },
                                as: 'prodAttr',
                                in: '$$prodAttr.value',
                              },
                            },
                          ],
                        },
                      ],
                    },
                  },
                },
              },
            },
            {
              $addFields: {
                matchedAttributeCount: {
                  $size: '$matchedAttributes',
                },
                totalAttributeCount: {
                  $size: {
                    $filter: {
                      input: '$attributes',
                      as: 'attr',
                      cond: {
                        $in: ['$$attr.attributeName', '$commonCompatibility'],
                      },
                    },
                  },
                },
              },
            },
            {
              $addFields: {
                unmatchedAttributes: {
                  $filter: {
                    input: '$attributes',
                    as: 'attr',
                    cond: {
                      $not: {
                        $in: ['$$attr', '$matchedAttributes'],
                      },
                    },
                  },
                },
              },
            },
            {
              $addFields: {
                unmatchedAttributes: {
                  $filter: {
                    input: '$unmatchedAttributes',
                    as: 'attr',
                    cond: {
                      $in: ['$$attr.attributeName', '$commonCompatibility'],
                    },
                  },
                },
              },
            },
            {
              $addFields: {
                unmatchedAttributeCount: {
                  $size: '$unmatchedAttributes',
                },
                mappedPercentage: {
                  $cond: [
                    {
                      $eq: ['$totalAttributeCount', 0],
                    },
                    0,
                    {
                      $multiply: [
                        {
                          $divide: [
                            '$matchedAttributeCount',
                            '$totalAttributeCount',
                          ],
                        },
                        100,
                      ],
                    },
                  ],
                },
              },
            },
          ],
          as: 'matchedAccessories',
        },
      },
      {
        $project: {
          attributes: 1,
          matchedAccessories: {
            $concatArrays: [
              {
                $filter: {
                  input: '$matchedAccessories',
                  as: 'accessory',
                  cond: {
                    $eq: ['$$accessory.mappedPercentage', 100],
                  },
                },
              },
              {
                $map: {
                  input: {
                    $filter: {
                      input: '$matchedAccessories',
                      as: 'accessory',
                      cond: {
                        $ne: ['$$accessory.mappedPercentage', 100],
                      },
                    },
                  },
                  as: 'accessory',
                  in: {
                    $mergeObjects: [
                      '$$accessory',
                      {
                        mappedPercentage: {
                          $multiply: [
                            {
                              $divide: [
                                '$$accessory.matchedAttributeCount',
                                {
                                  $cond: [
                                    {
                                      $eq: [
                                        '$$accessory.totalAttributeCount',
                                        0,
                                      ],
                                    },
                                    1,
                                    '$$accessory.totalAttributeCount',
                                  ],
                                },
                              ],
                            },
                            100,
                          ],
                        },
                      },
                    ],
                  },
                },
              },
            ],
          },
        },
      },
    ];

    // eslint-disable-next-line prefer-const
    result = await this.productModel.aggregate(pipeline).exec();
    // Filter the matchedAccessories array
    if (retailerId && retailerData.isElasticSearch === false) {
      result[0].matchedAccessories = result[0].matchedAccessories.filter(
        (accessory) => {
          return accessory?.retailers?.some((retailer) => {
            return (
              retailer?.retailerId.toString() === retailerId &&
              retailer.status === true
            );
          });
        },
      );

      result[0].matchedAccessories = result[0].matchedAccessories.map(
        (accessory) => {
          if (accessory?.retailers) {
            const filteredRetailers = accessory.retailers.filter((retailer) => {
              return retailer?.retailerId.toString() === retailerId;
            });

            if (filteredRetailers.length > 0) {
              accessory.retailers = filteredRetailers;
            } else {
              accessory.retailers = [];
            }
          }

          return accessory;
        },
      );
    } else {
      result[0].matchedAccessories = result[0].matchedAccessories.filter(
        (accessory) => {
          return accessory.status === 'active';
        },
      );
    }

    // // Extract all the accessory IDs from the 'matchedAccessories' arrays in all objects
    const allAccessoryIds: any[] = result.flatMap((product) =>
      product.matchedAccessories.map((accessory) => accessory._id),
    );

    // Find all the accessories with the extracted IDs and populate 'regions'
    const populatedAccessories = await this.accessoryModel
      .find({ _id: { $in: allAccessoryIds } })
      .populate('regions')
      .populate('subcategory')
      .exec();

    // Iterate through the result array and populate the 'regions' field for each object's 'matchedAccessories'
    result.forEach((product) => {
      product.matchedAccessories = product.matchedAccessories.map(
        (accessory) => {
          const populatedAccessory = populatedAccessories.find((populated) =>
            populated._id.equals(accessory._id),
          );
          return {
            ...accessory,
            regions: populatedAccessory ? populatedAccessory.regions : [],
            subcategory: populatedAccessory
              ? populatedAccessory.subcategory
              : [],
          };
        },
      );
    });

    // const commonCompatibility =
    //   result[0].matchedAccessories[0].commonCompatibility;

    const temp = result[0].matchedAccessories.reduce((acc: any, temp1: any) => {
      acc.push(...temp1.commonCompatibility);
      return acc;
    }, []);

    const commonCompatibility = [...new Set<any>(temp)];
    // console.log(commonCompatibility)
    // result[0].matchedAccessories[0].commonCompatibility;

    const attributes = result[0].attributes;
    // Step 1: Filter attributes based on commonCompatibility
    const filteredAttributes = attributes.filter((attr) =>
      commonCompatibility.includes(attr.attributeName),
    );

    function removeSpecialCharacters(str) {
      return str.replace(/[^a-zA-Z0-9]/g, '');
    }
    function checkPartialMatch(filterAttr, accAttr) {
      filterAttr = removeSpecialCharacters(filterAttr);
      accAttr = removeSpecialCharacters(accAttr);

      return filterAttr.includes(accAttr) || accAttr.includes(filterAttr);
    }

    const matchedAccessoriesSubcategory = [];

    // Step 2: Loop through each accessory and perform matching
    result[0].matchedAccessories.forEach((accessory) => {
      matchedAccessoriesSubcategory.push(accessory.subcategory.subcategoryName);
      const matchedAttributes = [];
      const unmatchedAttributes = [];

      accessory.attributes.forEach((accAttr) => {
        const matchingAttributes = filteredAttributes.filter((filterAttr) => {
          if (accAttr.value !== '')
            if (filterAttr.attributeName === accAttr.attributeName) {
              if (
                filterAttr.attributeName === 'AC adapter power' ||
                filterAttr.attributeName ===
                'USB 3.2 Gen 2 (3.1 Gen 2) Type-C ports quantity'
              ) {
                return parseInt(filterAttr.value) <= parseInt(accAttr.value);
              }
              const isPartialMatch = checkPartialMatch(
                filterAttr.value,
                accAttr.value,
              );
              return isPartialMatch;
            }
          return false;
        });

        if (matchingAttributes.length > 0) {
          matchedAttributes.push(...matchingAttributes);
        } else {
          unmatchedAttributes.push(accAttr);
        }
      });

      // Step 3: Update accessory's matchedAttributes and unmatchedAttributes arrays
      accessory.matchedAttributes = matchedAttributes;
      accessory.unmatchedAttributes = unmatchedAttributes;

      // Step 4: Calculate mappedPercentage and update accessory's mappedPercentage
      const totalAttributes = accessory.totalAttributeCount;
      const matchedAttributesCount = matchedAttributes.length;
      const mappedPercentage = (matchedAttributesCount / totalAttributes) * 100;
      accessory.mappedPercentage = mappedPercentage;
    });

    result[0].matchedAccessories.sort(
      (a, b) => b.mappedPercentage - a.mappedPercentage,
    );

    // Calculate the starting index and ending index for the current page
    const startIndex = (page - 1) * pageSize;
    const endIndex = startIndex + pageSize;

    result[0].matchedAccessories = result[0].matchedAccessories.slice(
      startIndex,
      endIndex,
    );

    const getAllSubcategory = await this.subcategoryModel
      .find({
        deletedAt: null,
      })
      .select('subcategoryName translations _id')
      .lean();

    const subcategoryCounts = {};
    matchedAccessoriesSubcategory.forEach((subcategory) => {
      subcategoryCounts[subcategory] =
        (subcategoryCounts[subcategory] || 0) + 1;
    });

    const updatedAllSubcategory = getAllSubcategory.map(
      (subcategoryObj: any) => {
        const count = subcategoryCounts[subcategoryObj.subcategoryName] || 0;
        return { ...subcategoryObj, count };
      },
    );

    result[0].allSubcategory = updatedAllSubcategory;
    result[0].product = ProductData;
    return result;
  }

  async getProductFromStoreFront(region: string, search: string): Promise<any> {
    const regionDetails = await this.regionModel
      .findById(region)
      .select('shopify_shop shopify_api_access_token');

    const shopify = new ShopifyClient({
      shopName: regionDetails.shopify_shop,
      accessToken: regionDetails.shopify_api_access_token,
    });
    // console.log(search);
    const query = `
      query GetAllProducts($search: String, $first: Int!) {
        products(first: $first, query: $search) {
          edges {
            node {
              id
              title
              handle
              productType
              createdAt
              updatedAt
              images(first: 5) {
                edges {
                  node {
                    id
                    src
                    altText
                  }
                }
              }
              status
            }
          }
        }
      }
    `;

    let activeProd = 'status:active';
    const variables = {
      search: search ? activeProd + ` *${search}*` : activeProd,
      first: 10,
    };

    const result = await shopify.graphql(query, variables);
    // const products = result.products.edges.map((edge: any) => edge.node);

    // Extract the image URLs directly as an array along with other fields
    const products = result.products.edges.map((edge: any) => {
      const node = edge.node;
      const images = node.images.edges.map((image: any) => image.node.src);
      return {
        ...node,
        images: images,
      };
    });
    return products;
  }

  async getProductFromStoreFrontBulkUpload(
    region: string,
    search: string,
  ): Promise<any> {
    const regionDetails = await this.regionModel
      .findById(region)
      .select('shopify_shop shopify_api_access_token');

    const shopify = new ShopifyClient({
      shopName: regionDetails.shopify_shop,
      accessToken: regionDetails.shopify_api_access_token,
    });

   const query = `
  query GetAllProducts($search: String, $first: Int!) {
    products(first: $first, query: $search) {
      edges {
        node {
          id
          title
          handle
          productType
          createdAt
          updatedAt
          images(first: 5) {
            edges {
              node {
                id
                src
                altText
              }
            }
          }
          variants(first: 10) {
            edges {
              node {
                id
                title
                sku
                price
                compareAtPrice
                inventoryQuantity
                availableForSale
                selectedOptions {
                  name
                  value
                }
              }
            }
          }
          status
        }
      }
    }
  }
`;

    const variables = {
      search: search ? `*${search}*` : null,
      first: 10,
    };

    const result = await shopify.graphql(query, variables);

    // Extract the image URLs directly as an array along with other fields
    const products = result.products.edges.map((edge: any) => {
      const node = edge.node;
      const images = node.images.edges.map((image: any) => image.node.src);
      
      // Extract variants as array of variant objects
      const variants = node.variants.edges.map((variant: any) => variant.node);
      
      return {
        id: node.id,
        title: node.title,
        handle: node.handle,
        productType: node.productType,
        createdAt: node.createdAt,
        updatedAt: node.updatedAt,
        images: images,
        variants: variants,
        status: node.status,
      };
    });

    // console.log(products, "storeMappedProduct");
    return products;
  }

  async getSingleProductFromShopify(id: any, regionId: any, languageId: any) {
    try {
      const translate = new Translate({
        key: process.env.GOOGLE_TRANSLATION_KEY,
      });
      // Find region details from your database
      const regionDetails = await this.regionModel
        .findById(regionId)
        .select('shopify_shop shopify_api_access_token language')
        .lean();

      let language;
      if (languageId !== undefined) {
        language = languageId;
      } else {
        language = regionDetails.language[0];
      }

      const languageData = await this.languageModel
        .findById(language)
        .select('languageCode languageName _id')
        .lean();

      // Create a Shopify client
      const shopify = new ShopifyClient({
        shopName: regionDetails.shopify_shop,
        accessToken: regionDetails.shopify_api_access_token,
      });

      // Get the product from Shopify
      const shopifyProduct: any = await shopify.product.get(id);

      const titleValue = await translate.translate(
        shopifyProduct.title,
        languageData.languageCode,
      );

      shopifyProduct.translation = {
        title: titleValue[0],
      };

      // Define the Axios GET request URL
      const apiUrl = `https://${regionDetails.shopify_shop}/admin/api/2023-07/products/${id}/metafields.json`;

      // Define the headers for the Axios request
      const headers = {
        'X-Shopify-Access-Token': `${regionDetails.shopify_api_access_token}`,
      };

      // Make the Axios GET request
      const axiosResponse = await axios.get(apiUrl, { headers });

      shopifyProduct.metafields = axiosResponse.data.metafields;

      // Iterate through the metafields array
      for (const metafield of shopifyProduct.metafields) {
        // Check if the "key" matches one of the specified values
        if (
          ['long_description', 'features', 'prod_specs'].includes(metafield.key)
        ) {
          try {
            const metafieldValue = await translate.translate(
              metafield.value,
              languageData.languageCode,
            );
            // Add the translation to the metafield object
            metafield.translation = {
              languageId: languageData._id,
              languageName: languageData.languageName,
              value: metafieldValue[0],
            };
          } catch (error) {
            console.log('error', error);
          }
        }
      }

      // Return the combined data
      return shopifyProduct;
    } catch (error) {
      throw error; // You might want to handle this error more gracefully
    }
  }

  async getPagesFromShopify(id: any, regionId: any) {
    try {
      const aboutPage = await this.pagesModel.find({
        handle: id,
        regionId: regionId,
      });
      return aboutPage;
    } catch (error) {
      throw error; // You might want to handle this error more gracefully
    }
  }

  async getPagesFromShopifySeed(id: any) {
    try {
      const translate = new Translate({
        key: process.env.GOOGLE_TRANSLATION_KEY,
      });

      const regionDetails = await this.regionModel
        .findById({ _id: id })
        .select('shopify_shop shopify_api_access_token language');

      new ShopifyClient({
        shopName: regionDetails.shopify_shop,
        accessToken: regionDetails.shopify_api_access_token,
      });

      // Define the Axios GET request URL
      const apiUrl = `https://${regionDetails.shopify_shop}/admin/api/2023-07/pages.json`;

      // Define the headers for the Axios request
      const headers = {
        'X-Shopify-Access-Token': `${regionDetails.shopify_api_access_token}`,
      };

      // Make the Axios GET request
      const axiosResponse = await axios.get(apiUrl, { headers });

      const pages = axiosResponse.data.pages;

      const aboutPages = pages.filter(function (page) {
        return page.handle === 'about';
      });

      const allLanguages = await this.languageModel
        .find({
          deletedAt: null,
          isSelected: true,
        })
        .select('languageCode languageName _id')
        .lean();

      // Filter the first array based on ids present in the second array
      const filteredArray = allLanguages.filter((item) =>
        regionDetails.language.includes(item._id),
      );

      const translations = [];

      // Translate and save the content for each language
      for (const language of filteredArray) {
        const translatedContent = await translate.translate(
          aboutPages[0].body_html,
          language.languageCode,
        );

        translations.push({
          languageName: language.languageName,
          translation: translatedContent[0],
          languageId: language._id,
        });
      }

      aboutPages[0].translation = translations;
      aboutPages[0].regionId = id;

      return aboutPages;
    } catch (error) {
      console.log(error);
    }
  }

  // async getBrandProperties(brand, notebook) {
  //   let brandProperties = {};
  //   switch (brand) {
  //     case 'hp':
  //       brandProperties = {
  //         modelNumber: `${brand} ${notebook['Model with Part Number']} in laptops`,
  //         modelNumberForIncludes: `${notebook['Model Number']} `,
  //         partNumber: notebook['Part Number'],
  //         productName: `${brand} ${notebook['Model with Part Number']}`,
  //         hpManufacturerSide: `${notebook['Model Number']} `,
  //       };
  //       break;
  //     case 'lenovo':
  //       brandProperties = {
  //         modelNumber: `${notebook['Brand']} ${notebook['Model']} ${notebook['Part Number']} in laptops`,
  //         modelNumberForIncludes: `${notebook['Model']}`,
  //         partNumber: notebook['Part Number'],
  //         productName: `${brand} ${notebook['Model with Part Number']}`,
  //         hpManufacturerSide: notebook['Part Number'],
  //       };
  //       // Add values for Lenovo
  //       break;
  //     case 'asus lap':
  //       brandProperties = {
  //         modelNumber: `${notebook['Brand']} ${notebook['Model']} ${notebook['Model Number']} in laptops`,
  //         modelNumberForIncludes: `${notebook['Model']}`,
  //         partNumber: notebook['Model Number'],
  //         productName: `${brand} ${notebook['Model with Part Number']}`,
  //         hpManufacturerSide: `${notebook['Brand']} ${notebook['Model']} ${notebook['Model Number']}`,
  //       };
  //       // Add values for Lenovo
  //       break;
  //     case 'dell':
  //       brandProperties = {
  //         modelNumber: `${notebook['Brand']} ${notebook['Model']} ${notebook['Model Number']} in laptops`,
  //         modelNumberForIncludes: `${notebook['Model']} ${notebook['Model Number']}`,
  //         partNumber: notebook['Model Number'],
  //         productName: `${brand} ${notebook['Model with Part Number']}`,
  //         hpManufacturerSide: `${notebook['Brand']} ${notebook['Model']} ${notebook['Model Number']}`,
  //       };
  //       // Add values for Lenovo
  //       break;
  //     case 'acer':
  //       brandProperties = {
  //         modelNumber: `${notebook['Brand']} ${notebook['Model']} ${notebook['Model Number']} in laptops`,
  //         modelNumberForIncludes: `${notebook['Model Number']}`,
  //         partNumber: notebook['Model Number'],
  //         productName: `${brand} ${notebook['Model with Part Number']}`,
  //         hpManufacturerSide: `${notebook['Brand']} ${notebook['Model']} ${notebook['Model Number']}`,
  //       };
  //       // Add values for Lenovo
  //       break;
  //     case 'microsoft':
  //       const partNumber = notebook['Part Number'];
  //       const modelNumberField = partNumber
  //         ? partNumber
  //         : `${notebook['Brand']} ${notebook['Model']} ${notebook['Model Number']} in laptops`;

  //       brandProperties = {
  //         modelNumber: modelNumberField,
  //         modelNumberForIncludes: `${notebook['Model']} ${notebook['Model Number']}`,
  //         partNumber: notebook['Part Number'],
  //         productName: `${brand} ${notebook['Model with Part Number']}`,
  //         hpManufacturerSide: `${notebook['Model']}`,
  //       };
  //       // Add values for Lenovo
  //       break;
  //     // Add cases for other brands if needed
  //     default:
  //       // Default values
  //       break;
  //   }
  //   return brandProperties;
  // }

  async getBrandProperties(brand, notebook) {
    let brandProperties = {};
    switch (brand) {
      case 'hp':
        brandProperties = {
          modelNumber: `${brand} ${notebook['Model with Part Number']} in laptops`,
          modelNumberForIncludes: `${notebook['Model Number']} `,
          partNumber: notebook['Part Number'],
          productName: `${brand} ${notebook['Model with Part Number']}`,
          hpManufacturerSide: `${notebook['Model Number']} `,
        };
        break;
      case 'lenovo':
        brandProperties = {
          modelNumber: `${notebook['Brand']} ${notebook['Model with Part Number']} in laptops`,
          modelNumberForIncludes: `${notebook['Model Number']}`,
          partNumber: notebook['Model Number'],
          productName: `${brand} ${notebook['Model with Part Number']}`,
          hpManufacturerSide: notebook['Part Number'],
        };
        // Add values for Lenovo
        break;
      case 'asus':
        brandProperties = {
          modelNumber: `${notebook['Brand']} ${notebook['Model']} ${notebook['Model Number']} in laptops`,
          modelNumberForIncludes: `${notebook['Model']}`,
          partNumber: notebook['Model Number'],
          productName: `${brand} ${notebook['Model with Part Number']}`,
          hpManufacturerSide: `${notebook['Brand']} ${notebook['Model']} ${notebook['Model Number']}`,
        };
        // Add values for Lenovo
        break;
      case 'dell':
        brandProperties = {
          modelNumber: `${notebook['Brand']} ${notebook['Model']} ${notebook['Model Number']} in laptops`,
          modelNumberForIncludes: `${notebook['Model']} ${notebook['Model Number']}`,
          partNumber: notebook['Model Number'],
          productName: `${brand} ${notebook['Model with Part Number']}`,
          hpManufacturerSide: `${notebook['Brand']} ${notebook['Model']} ${notebook['Model Number']}`,
        };
        // Add values for Lenovo
        break;
      case 'acer':
        brandProperties = {
          modelNumber: `${notebook['Brand']} ${notebook['Model']} ${notebook['Model Number']} in laptops`,
          modelNumberForIncludes: `${notebook['Model']} ${notebook['Model Number']}`,
          partNumber: notebook['Model Number'],
          productName: `${brand} ${notebook['Model with Part Number']}`,
          hpManufacturerSide: `${notebook['Brand']} ${notebook['Model']} ${notebook['Model Number']}`,
        };
        // Add values for Lenovo
        break;
      case 'microsoft':
        const partNumber = notebook['Part Number'];
        const modelNumberField = partNumber
          ? partNumber
          : `${notebook['Brand']} ${notebook['Model']} ${notebook['Model Number']} in laptops`;

        brandProperties = {
          modelNumber: modelNumberField,
          modelNumberForIncludes: `${notebook['Model']} ${notebook['Model Number']}`,
          partNumber: notebook['Part Number'],
          productName: `${brand} ${notebook['Model with Part Number']}`,
          hpManufacturerSide: `${notebook['Model']}`,
        };
        // Add values for Lenovo
        break;
      // Add cases for other brands if needed
      default:
        // Default values
        break;
    }
    return brandProperties;
  }

  async updateSearchResult(searchResult, req) {
    // console.log(3738)
    if (!searchResult.hasOwnProperty('subcategory')) {
      searchResult.subcategory = req.body.subcategory;
    }
    if (!searchResult.hasOwnProperty('category')) {
      searchResult.category = req.body.category;
    }
    if (!searchResult.hasOwnProperty('description')) {
      searchResult.description = '';
    }
    if (!searchResult.hasOwnProperty('regions')) {
      searchResult.regions = req.body.regions || [];
    }

    searchResult.addProductFrom = 'M';
  }

  async findExistingProduct(searchResult) {
    const query: any = {
      productName: searchResult.productName,
      modelNumber: searchResult.modelNumber,
      deletedAt: null,
    };

    if (searchResult.regions.length > 0) {
      query.regions = { $in: searchResult.regions };
    }

    return await this.productModel
      .findOne(query)
      .populate('regions', 'regionName');
  }

  // old logic

  // async documentSaveProduct(file: any, req: any) {
  //   // Replace 'your_file.xlsx' with the path to your Excel file
  //   const workbook = XLSX.readFile(file.path);
  //   const sheetName = workbook.SheetNames[0]; // Assuming you want to read the first sheet

  //   // Get worksheet data as an array of objects
  //   const worksheetData = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

  //   const regionData = await this.regionModel
  //     .find({ _id: req.body.regions })
  //     .select('regionName')
  //     .lean();

  //   let newProductCount = 0;
  //   let duplicateProductCount = 0;
  //   const allProducts = [];
  //   const notFountProducts = [];
  //   for (const notebook of worksheetData) {
  //     const brand = notebook['Brand'];
  //     const brandProperties: any = await this.getBrandProperties(
  //       brand,
  //       notebook,
  //     );

  //     let searchResult: any = await this.searchIceCatAPI(
  //       brandProperties.modelNumber,
  //       req,
  //       brandProperties.partNumber,
  //       brandProperties.productName,
  //       brandProperties.modelNumberForIncludes,
  //     );
  //     // console.log('searchResult', searchResult);
  //     if (searchResult === null) {
  //       if (brandProperties.hpManufacturerSide) {
  //         console.log('Go to manufacturer');
  //         const hPmanufacturerSearch = await this.getProductIcecatBulk(
  //           brandProperties.hpManufacturerSide,
  //           brand,
  //         );

  //         if (hPmanufacturerSearch && hPmanufacturerSearch.length > 0) {
  //           req.body.productName = hPmanufacturerSearch[0]?.product_id;
  //           searchResult = await this.getProductDataFromScrap(req);

  //           if (searchResult) {
  //             this.updateSearchResult(searchResult, req);
  //           }
  //         }
  //       }
  //     }

  //     if (searchResult) {
  //       console.log('Go to DB');
  //       const existingProduct = await this.findExistingProduct(searchResult);

  //       if (existingProduct) {
  //         duplicateProductCount++;

  //         allProducts.push({
  //           searchResult,
  //           regions: existingProduct.regions,
  //           isAdded: false,
  //           message: 'Duplicate product found',
  //         });
  //       } else {
  //         const newProduct = await this.productModel.create(searchResult);
  //         const newProductData = await this.getProductById(newProduct._id);
  //         newProductCount++;

  //         allProducts.push({
  //           searchResult,
  //           regions: newProductData.regions,
  //           isAdded: true,
  //           message: 'Product sucessfully added',
  //         });
  //       }
  //     } else {
  //       duplicateProductCount++;

  //       notFountProducts.push({
  //         searchResult: { modelNumber: brandProperties.productName },
  //         regions: regionData,
  //         isAdded: false,
  //         message: 'Product not found',
  //       });
  //     }
  //     console.log('Next Product Check');
  //   }
  //   console.log('Done');
  //   // Delete the file from the directory
  //   fs.unlinkSync(file.path);

  //   // Send the array in the response
  //   return {
  //     newProductCount,
  //     duplicateProductCount,
  //     allProducts,
  //     notFountProducts,
  //   };
  // }


 

// bulk upload

async documentSaveProducts(file: any, req: any) {
  try {
    //  Read and parse Excel file
    const workbook = XLSX.readFile(file.path);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const worksheetData = XLSX.utils.sheet_to_json(worksheet, { range: 1 , 
      raw: false , 
      defval: ''});
      if (worksheetData.length > 0) {

        worksheetData.splice(0, 1);
        // console.log(' Excel Row 3 deleted. Remaining rows:', worksheetData.length);
      } else {
        console.log(' No data rows found to delete');
      }
    const exampleObject = req.body;

    // Helper functions
    const fetchValueByHeader = (row, header) => {
      const value = row[header] || null;
      if (header && !value) {

      }
      return value;
    };

    // Helper function to find unit column for an attribute
    const findUnitColumnForAttribute = (row, attributeName) => {
 
      const commonUnitMapping = {
      
        'Width': 'Width, Depth, Height (Unit)',
        'Depth': 'Width, Depth, Height (Unit)', 
        'Height': 'Width, Depth, Height (Unit)',
        
        
        'Height front': 'Height front/rear (Unit)',
        'Height rear': 'Height front/rear (Unit)',
        'Height (front)': 'Height front/rear (Unit)',
        'Height (rear)': 'Height front/rear (Unit)',
        
        
        'Legacy AC adapter tip size': 'Legacy AC adapter tip size (Unit)',
        
        
        'Weight': 'Weight (Unit)',
        
        // Add more mappings as needed
      };
      
      // First check if there's a common unit mapping for this attribute
      const commonUnitColumn = commonUnitMapping[attributeName];
      if (commonUnitColumn && row[commonUnitColumn]) {
        return row[commonUnitColumn];
      }
      
      // Fallback to individual unit column format
      const individualUnitColumn = `${attributeName} (Unit)`;
      if (row[individualUnitColumn]) {
        return row[individualUnitColumn];
      }
      
      // No unit found
      return null;
    };

    // Enhanced helper function to check if attributes actually changed (only attributeName and value)
    const checkAttributesChangedDetailed = (existingAttributes, newAttributes) => {
      console.log(`Checking attributes changes...`);
      console.log(`Existing attributes count: ${existingAttributes?.length || 0}`);
      console.log(`New attributes count: ${newAttributes?.length || 0}`);
      
      // If both are empty/undefined, no change
      if ((!existingAttributes || existingAttributes.length === 0) && 
          (!newAttributes || newAttributes.length === 0)) {
        console.log(`Both attribute arrays are empty - no changes`);
        return false;
      }
      
      // If one is empty and other has content, there's a change
      if ((!existingAttributes || existingAttributes.length === 0) && 
          newAttributes && newAttributes.length > 0) {
        console.log(`New attributes added - change detected`);
        return true;
      }
      
      if (existingAttributes && existingAttributes.length > 0 && 
          (!newAttributes || newAttributes.length === 0)) {
        console.log(`All attributes removed - change detected`);
        return true;
      }
      
      // If lengths are different, there's a change
      if (existingAttributes.length !== newAttributes.length) {
        console.log(`Attribute count changed: ${existingAttributes.length} → ${newAttributes.length}`);
        return true;
      }
      
      // Create maps for easier comparison (using attributeName as key)
      const existingMap = new Map();
      existingAttributes.forEach(attr => {
        if (attr.attributeName) {
          existingMap.set(attr.attributeName, attr.value);
        }
      });
      
      const newMap = new Map();
      newAttributes.forEach(attr => {
        if (attr.attributeName) {
          newMap.set(attr.attributeName, attr.value);
        }
      });
      
      // Check if any attributeName or value changed
      for (const [attributeName, value] of existingMap) {
        if (!newMap.has(attributeName)) {
          console.log(`Attribute "${attributeName}" was removed`);
          return true;
        }
        
        if (newMap.get(attributeName) !== value) {
          console.log(`Attribute "${attributeName}" value changed: "${value}" → "${newMap.get(attributeName)}"`);
          return true;
        }
      }
      
      // Check for newly added attributes
      for (const [attributeName, value] of newMap) {
        if (!existingMap.has(attributeName)) {
          console.log(`New attribute "${attributeName}" added with value: "${value}"`);
          return true;
        }
      }
      
      console.log(`No actual changes in attributeName or value detected`);
      return false;
    };

    // Helper function to check if critical fields have changed
    const hasCriticalChanges = (existingProduct, newProduct) => {
      // Check if displayName has changed  
      const displayNameChanged = existingProduct.displayName !== newProduct.displayName;
      
      // Enhanced attributes comparison - only check attributeName and value
      const attributesChanged = checkAttributesChangedDetailed(existingProduct.attributes || [], newProduct.attributes || []);
      
      // console.log(`Critical changes check result: DisplayName=${displayNameChanged}, Attributes=${attributesChanged}`);
      
      return {
        hasChanges: displayNameChanged || attributesChanged,
        displayNameChanged, 
        attributesChanged
      };
    };

    // Helper function to merge attributes with smart removal
    const smartMergeWithRemoval = (existingAttributes = [], newAttributes = [], exampleObject) => {
     
      const mappedAttributeNames = new Set();

      if (exampleObject.attributesArray && Array.isArray(exampleObject.attributesArray)) {
        exampleObject.attributesArray.forEach(attr => {
          try {
            const parsed = JSON.parse(attr);
            if (parsed.value) {
              mappedAttributeNames.add(parsed.value);
            }
          } catch (e) {
            console.error('Error parsing attribute:', attr);
          }
        });
      }

     
      const unmappedExistingAttributes = existingAttributes.filter(attr =>
        !mappedAttributeNames.has(attr.attributeName)
      );

      
      return [...unmappedExistingAttributes, ...newAttributes];
    };

    

    // Helper function to get available identifiers
    const getAvailableIdentifiers = (row, exampleObject) => {
      const identifiers: any = {};

      // Check ProductId
      const productIdValue = fetchValueByHeader(row, exampleObject.ProductId || 'ProductId');
      if (productIdValue && productIdValue.toString().trim() !== '') {
        identifiers.ProductId = productIdValue.toString().trim();
      }

      // Check modelNumber  
      const modelNumberValue = fetchValueByHeader(row, exampleObject.modelNumber || 'modelNumber');
      if (modelNumberValue && modelNumberValue.toString().trim() !== '') {
        identifiers.modelNumber = modelNumberValue.toString().trim();
      }

        // Check productName
        // const productNameValue = fetchValueByHeader(row, exampleObject.productName || 'productName');
        // if (productNameValue && productNameValue.toString().trim() !== '') {
        //   identifiers.productName = productNameValue.toString().trim();
        // }

      // check displayName
      const displayNameValue = fetchValueByHeader(row, exampleObject.displayName || 'displayName');
      if (displayNameValue && displayNameValue.toString().trim() !== '') {
        identifiers.displayName = displayNameValue.toString().trim();
      }


        const brandValue = fetchValueByHeader(row, exampleObject.brand || 'brand');
        if (brandValue && brandValue.toString().trim() !== '') {
          identifiers.brand = brandValue.toString().trim();
        }

        // Check model
        const modelValue = fetchValueByHeader(row, exampleObject.model || 'model');
        if (modelValue && modelValue.toString().trim() !== '') {
          identifiers.model = modelValue.toString().trim();
        }
        //  console.log(identifiers , "identifiers")
        return identifiers;
      };

    // Pre-fetch all regions for lookup
    const allRegions = await this.regionModel.find({}).select('_id regionName').lean();

    const regionMap = new Map();
    allRegions.forEach(region => {
      regionMap.set(region.regionName.toLowerCase(), region._id);
    });

    // Pre-fetch all units from unit table for lookup
    const allUnits = await this.unitModel.find({}).select('_id name').lean();
    const supportedUnitsMap = new Map();
    allUnits.forEach(unit => {
      supportedUnitsMap.set(unit.name.toLowerCase(), unit);
    });

    // Get fallback region ID from request
    const fallbackRegionId = req.body.region;

    // console.log('Fallback region ID from request:', fallbackRegionId);

    const createObjectsWithDynamicValues = (exampleObject, data) => {
      const validProducts = [];
      const failedProducts = [];
      const unitValidationWarnings = [];

      data.forEach((row, index) => {

        // Get available identifiers
        const availableIdentifiers = getAvailableIdentifiers(row, exampleObject);
        const identifierCount = Object.keys(availableIdentifiers).length;

        if (identifierCount === 0) {
          // Skip this product if all identifiers are missing
          const productNameForFailed = fetchValueByHeader(row, exampleObject.productName || 'productName') ||
            fetchValueByHeader(row, 'ProductName') ||
            'Unknown Product';

          failedProducts.push({
            rowIndex: index + 2,
            reason: 'Missing all required identifiers: ProductId, modelNumber, and productName are all empty or missing',
            rowData: row,
            productName: productNameForFailed
          });
          return; // Skip this row
        }

        const newRowObject: any = {};
        const currentRowWarnings = [];

        for (const key in exampleObject) {
          const header = exampleObject[key];

          if (key === 'regions') {
            // Check if sheet has region column data
            const sheetRegionName = fetchValueByHeader(row, 'Regions') ||
              fetchValueByHeader(row, 'regions') ||
              fetchValueByHeader(row, 'region') ||
              fetchValueByHeader(row, 'Region') ||
              fetchValueByHeader(row, 'regionName') ||
              fetchValueByHeader(row, 'RegionName');

            if (sheetRegionName) {
              // Find region ID from sheet region name
              const regionId = regionMap.get(sheetRegionName.toString().toLowerCase());
              if (regionId) {
                newRowObject[key] = [regionId];
              } else {
                newRowObject[key] = [fallbackRegionId];
              }
            } else {
              // No region in sheet, use fallback from request
              newRowObject[key] = [fallbackRegionId];
            }

          } else if (key === 'category' || key === 'subcategory') {
            newRowObject[key] = exampleObject[key];
          } else if (key === 'attributesArray') {
            if (!Array.isArray(exampleObject.attributesArray)) {
              exampleObject.attributesArray = [exampleObject.attributesArray];
            }

            const newAttributes = exampleObject.attributesArray
              .map((attribute, attrIndex) => {
                const temp = JSON.parse(attribute);
                const value = fetchValueByHeader(row, temp.value);
                if (value) {

                  // Use the new helper function to find unit column
                  const unitValue = findUnitColumnForAttribute(row, temp.value);

                  if (unitValue && unitValue.toString().trim() !== '') {
                    // Unit column found with value
                  }

                  // Check if unit exists in database unit table
                  if (unitValue && unitValue.toString().trim() !== '') {
                    const sheetUnitName = unitValue.toString().trim().toLowerCase();
                    const dbUnit = supportedUnitsMap.get(sheetUnitName);

                    if (dbUnit) {
                      // Unit found in database, use it
                      temp.unit = {
                        _id: dbUnit._id,
                        name: dbUnit.name
                      };
                    } else {
                      // Unit not found in database, use default from frontend and add warning
                      const warningMessage = `Unit "${unitValue}" for attribute "${temp.value}" is not found in database. Using default unit "${temp.unit?.name || 'N/A'}".`;

                      currentRowWarnings.push({
                        attributeName: temp.value,
                        sheetUnit: unitValue,
                        defaultUnit: temp.unit?.name || 'N/A',
                        message: warningMessage
                      });
                    }
                  }

                  const attributeWithValue = { ...temp, value, attributeName: temp.value };
                  const convertedAttribute = this.convertSpecificAttributeUnits(attributeWithValue, supportedUnitsMap);

                  return convertedAttribute;
                } else {

                }

                return null;
              })
              .filter(Boolean);

            if (newAttributes.length) {
              newRowObject.attributes = newAttributes;
            }

            } else if (key !== 'regions') { //  Fixed: Don't override regions
              const value = fetchValueByHeader(row, header);
            if (key === 'description') {
              if (value && value.toString().trim() !== '') {
                newRowObject[key] = value; // User ka description data use karo
              } else {
                // Description empty hai toh displayName use karo
                const displayNameValue = fetchValueByHeader(row, exampleObject.displayName || 'displayName');
                newRowObject[key] = displayNameValue || '';
              }
            } else {
              newRowObject[key] = value || '';
            }
            }
          }

        // Generate displayName - Priority: displayName > generated displayName
        if (exampleObject.displayName) {
          // If displayName exists in payload, use the value from Excel sheet for that column
          const payloadDisplayName = fetchValueByHeader(row, exampleObject.displayName);
          if (payloadDisplayName) {
            newRowObject.displayName = payloadDisplayName;
          } else {
            // If no value in Excel sheet for displayName column, generate it
            const displayNameParts = [];
            if (row.icecat_product_name && row.manufacturerPartNumber) {
              if (row.brand) displayNameParts.push(row.brand);
              if (row.product_family) displayNameParts.push(row.product_family);
              displayNameParts.push(row.icecat_product_name);
              displayNameParts.push(`(${row.manufacturerPartNumber})`);
            } else {
              if (row.ProductName) displayNameParts.push(row.ProductName);
              if (row.ModelNumber) displayNameParts.push(`(${row.ModelNumber})`);
            }
            newRowObject.displayName = displayNameParts.join(' ');
          }
        } else {

          // If displayName doesn't exist, generate from partNumber and icecat_product_name
          const displayNameParts = [];
          if (row.icecat_product_name && row.manufacturerPartNumber) {
            if (row.brand) displayNameParts.push(row.brand);
            if (row.product_family) displayNameParts.push(row.product_family);
            displayNameParts.push(row.icecat_product_name);
            displayNameParts.push(`(${row.manufacturerPartNumber})`);
          } else {
            if (row.ProductName) displayNameParts.push(row.ProductName);
            if (row.ModelNumber) displayNameParts.push(`(${row.ModelNumber})`);
          }
          newRowObject.displayName = displayNameParts.join(' ');

        }

        // Add unit validation warnings to the product object if any
        if (currentRowWarnings.length > 0) {
          unitValidationWarnings.push({
            rowIndex: index + 2,
            productName: fetchValueByHeader(row, exampleObject.productName || 'productName') || 'Unknown Product',
            modelNumber: fetchValueByHeader(row, exampleObject.modelNumber || 'modelNumber') || availableIdentifiers.modelNumber || '',
            warnings: currentRowWarnings
          });
        }

        let modelNumberText = row.manufacturerPartNumber || row.modelNumber || availableIdentifiers.modelNumber || '';
        newRowObject.familyName = newRowObject.displayName.replace(row.brand || '', '').replace('(' + modelNumberText + ')', '').trim();

        // Store the available identifiers for database search
        newRowObject._availableIdentifiers = availableIdentifiers;

        validProducts.push(newRowObject);
      });

      return { validProducts, failedProducts, unitValidationWarnings };
    };

      //  Fixed Helper function to find existing product based on available identifiers
      const findExistingProduct = async (product) => {
        const { regions, _availableIdentifiers, brand, model, modelNumber, displayName } = product;
        const identifiers = Object.keys(_availableIdentifiers);
        let baseQuery = {
          regions: { $in: regions },
          deletedAt: null,
        };

      // Always try individual field matches first (highest priority)
      const queries = [];

      // Priority 1: Try ProductId if available
      if (_availableIdentifiers.ProductId) {
        // If the ProductId looks like an ObjectId, try as _id first
        if (_availableIdentifiers.ProductId.match(/^[0-9a-fA-F]{24}$/)) {
          queries.push({
            ...baseQuery,
            _id: new mongoose.Types.ObjectId(_availableIdentifiers.ProductId)
          });
        }

        // Also try as ProductId field
        queries.push({
          ...baseQuery,
          ProductId: _availableIdentifiers.ProductId
        });
      }

      // Priority 2: Try modelNumber if available
      if (_availableIdentifiers.modelNumber) {
        queries.push({
          ...baseQuery,
          modelNumber: _availableIdentifiers.modelNumber
        });
      }

        // Priority 3: Try productName if available
        if (_availableIdentifiers.productName) {
          queries.push({
            ...baseQuery,
            productName: _availableIdentifiers.productName
          });
        }

        /* if (brand && brand.trim() !== '' &&
          model && model.trim() !== '' &&
          modelNumber && modelNumber.trim() !== '' &&
          displayName && displayName.trim() !== '') {

          queries.push({
            ...baseQuery,
            brand: brand.trim(),
            model: model.trim(),
            modelNumber: modelNumber.trim(),
            displayName: displayName.trim()
          });
        } */

        if(brand && brand.trim() !== '') {
          queries.push({
            ...baseQuery,
            brand: brand.trim(),
          });
        }

        if(model && model.trim() !== '') {
          queries.push({
            ...baseQuery,
            model: model.trim(),
          });
        }
        if(modelNumber && modelNumber.trim() !== ''){
          queries.push({
            ...baseQuery,
            modelNumber: modelNumber.trim(),
          });
        }
        if(displayName && displayName.trim() !== ''){
          queries.push({
            ...baseQuery,
            displayName: displayName.trim(),
          });
        }


      try {
        // Try each query until we find a match
        for (let i = 0; i < queries.length; i++) {
          const query = queries[i];
          const fieldName = Object.keys(query).find(key => !['regions', 'deletedAt'].includes(key));

          const existingProduct = await this.productModel.findOne(query).lean();
          if (existingProduct) {

            return existingProduct;
          }
        }

        return null;
      } catch (error) {
        console.error(` Error searching for product:`, error);
        return null;
      }
    };

    // Process data in batches
    const BATCH_SIZE = 20;
    const { validProducts, failedProducts, unitValidationWarnings } = createObjectsWithDynamicValues(exampleObject, worksheetData);

    let newProductsCount = 0;
    let updatedProductsCount = 0;
    let duplicateProductsCount = 0;
    let failedProductsCount = failedProducts.length;
    const allProducts = [];
    const masterChildNotifications = [];
    const translate = new Translate({ key: process.env.GOOGLE_TRANSLATION_KEY });

    const region = await this.regionModel
      .findById(fallbackRegionId)
      .select('language')
      .populate({
        path: 'language',
        select: 'languageCode languageName _id',
      })
      .lean();

    const allLanguages: any = region.language;

    // Process valid products in batches
    const totalBatches = Math.ceil(validProducts.length / BATCH_SIZE);

    for (let i = 0; i < validProducts.length; i += BATCH_SIZE) {
      const batchNumber = Math.floor(i / BATCH_SIZE) + 1;

      const batch = validProducts.slice(i, i + BATCH_SIZE);

      // Process batch in parallel
      const batchResults = await Promise.all(batch.map(async (product, productIndex) => {
        const globalIndex = i + productIndex;
        const { productName, regions, displayName, _availableIdentifiers } = product;

        // Find existing product using combination-based search
        const existingProduct = await findExistingProduct(product);
        console.log(`Processing product ${globalIndex + 1}/${validProducts.length} (Batch ${batchNumber}/${totalBatches}): "${productName}" - Existing product: ${existingProduct ? 'FOUND' : 'NOT FOUND'}`); 
        if (existingProduct) {
          // Handle updates with smart attribute merging and removal
          const tempProduct = { ...product };
          delete tempProduct.region;
          delete tempProduct.regions;
          delete tempProduct.category;
          delete tempProduct.subcategory;
          delete tempProduct._availableIdentifiers; // Remove helper field

          // Preserve existing values if new values are empty or null
          Object.keys(tempProduct).forEach(key => {
            if (key === 'description') {
              // Special handling for description
              if (!tempProduct[key] || tempProduct[key].toString().trim() === '') {
                // Description empty 
                tempProduct[key] = tempProduct.displayName || existingProduct.displayName || existingProduct[key] || '';
              }
            } else if (tempProduct[key] === '' || tempProduct[key] === null || tempProduct[key] === undefined) {
              if (existingProduct[key] !== undefined && existingProduct[key] !== null) {
                tempProduct[key] = existingProduct[key];
              }
            }
          });
        
          const mergedAttributes = smartMergeWithRemoval(
            existingProduct.attributes,
            tempProduct.attributes,
            exampleObject
          );

          

          const tempExistingProduct = {
            productName: existingProduct.productName,
            brand: existingProduct.brand,
            description: existingProduct.description,
            model: existingProduct.model,
            modelNumber: existingProduct.modelNumber,
            sku: existingProduct.sku,
            attributes: mergedAttributes,
          };

          // Update tempProduct to include merged attributes
          tempProduct.attributes = mergedAttributes;
          if (!tempProduct.description || tempProduct.description.toString().trim() === '') {
            tempProduct.description = tempProduct.displayName || existingProduct.displayName || '';
          }

          const hasDifference = !isEqual(tempProduct, tempExistingProduct);
          let masterChildLogicTriggered = false;
          
          if (hasDifference) {
            // SPECIFIC CONDITION CHECK: isMasterchild: true && (displayName changed || attributes changed)
            const criticalChanges = hasCriticalChanges(existingProduct, tempProduct);
            
           // Original code :
            if (existingProduct.isMasterchild && criticalChanges.hasChanges) {
              // console.log(`MASTER-CHILD LOGIC TRIGGERED: Product "${existingProduct.productName}" has critical changes`);
              // console.log(`Changes: DisplayName=${criticalChanges.displayNameChanged}, Attributes=${criticalChanges.attributesChanged}`);

            

              // UPDATED CODE - ProductId ko string me convert karke check kar rahe hain:
              const productIdAsString = existingProduct._id.toString();
              console.log(`Searching for product ID as string: ${productIdAsString}`);

              const masters = await this.mastersModel.find({
                ProductInfo: productIdAsString  // ProductId ko string format me check kar rahe hain
              });

              console.log(`Found ${masters.length} master collection(s) containing product ${productIdAsString}`);

              if (masters && masters.length > 0) {
                const masterIds = masters.map(master => master._id.toString());

                console.log(`Removing product from master collections: ${masterIds.join(', ')}`);

                // Remove product from ProductInfo and add to removedproduct array
                
                await Promise.all(
                  masterIds.map(async (masterId) => {
                    const updateResult = await this.mastersModel.findByIdAndUpdate(
                      masterId,
                      {
                        $addToSet: { removedproduct: productIdAsString }, 
                        $pull: { ProductInfo: productIdAsString } 
                      },
                      { new: true }
                    );
                    console.log(`Updated master ${masterId}:`, updateResult ? 'Success' : 'Failed');
                  })
                );

                // Set isMasterchild to false
                tempProduct.isMasterchild = false;
                masterChildLogicTriggered = true;

                console.log(`Product isMasterchild set to false`);

                // Send email notification
                if (this.emailService) {
                  const productName = tempProduct.displayName || tempProduct.productName || 'Unknown Product';
                  this.emailService.sendProductUpdateNotification(existingProduct._id, productName, masterIds)
                    .catch(error => {
                      console.error('Email notification failed:', error);
                    });
                }

                // Add to master child notifications
                const changeReasons = [];
                if (criticalChanges.displayNameChanged) changeReasons.push('Display Name');
                if (criticalChanges.attributesChanged) changeReasons.push('Attributes');

                masterChildNotifications.push({
                  productName: existingProduct.productName,
                  masterCollectionName: masters[0]?.keyword || masters[0]?.masterModel?.displayName || 'Unknown Collection',
                  message: `Product "${existingProduct.productName}" was removed from master collection due to changes in: ${changeReasons.join(', ')}.`,
                  changedFields: changeReasons,
                  productId: existingProduct._id,
                  masterIds: masterIds
                });

                console.log(`Product removed from ${masters.length} master collection(s) and moved to removedproduct array`);
              } else {
                console.log(`Product is isMasterchild: true but not found in any master collection`);
                // Still set to false as it has critical changes but wasn't found in masters
                tempProduct.isMasterchild = false;
                masterChildLogicTriggered = true;

                // Log for debugging
                console.log(`Searched for product ID as string: ${productIdAsString} in masters collection`);

                // Optional: Add a verification query to debug - YAHAN BHI STRING CHECK KARNA HAI
                const debugQuery = await this.mastersModel.find({
                  $or: [
                    { ProductInfo: productIdAsString }, // String format me check
                    { ProductInfo: { $in: [productIdAsString] } } // Array me string format me check
                  ]
                });
                console.log(`Debug query results: ${debugQuery.length} masters found`);
              }
            } else {
              // NORMAL UPDATE: Either not a master-child product OR no critical changes
              if (existingProduct.isMasterchild && !criticalChanges.hasChanges) {
                console.log(`NORMAL UPDATE: Master-child product "${existingProduct.productName}" has non-critical changes only. Keeping isMasterchild: true`);
                tempProduct.isMasterchild = existingProduct.isMasterchild; // Keep as true
              } else if (!existingProduct.isMasterchild) {
                console.log(`NORMAL UPDATE: Non master-child product "${existingProduct.productName}" being updated`);
                // Keep existing isMasterchild value (false)
                tempProduct.isMasterchild = existingProduct.isMasterchild;
              }
            }

              // Clean the product object before update
              const cleanProduct = { ...tempProduct };

              // Check if displayName has changed and add translations if needed
              const displayNameChanged = existingProduct.displayName !== cleanProduct.displayName;

              if (displayNameChanged && cleanProduct.displayName) {
                // Generate translations for the updated displayName
                const translations = await Promise.all(
                  allLanguages.map(async ({ languageName, languageCode, _id }) => {
                    try {
                      const [productNameTranslation] = await Promise.all([
                        translate.translate(cleanProduct.displayName, languageCode),
                      ]);
                      return {
                        languageName,
                        value: [
                          { displayName: productNameTranslation[0] },
                        ],
                        languageId: _id,
                      };
                    } catch (error) {
                      console.error(`Translation failed for ${languageName}:`, error.message);
                      return {
                        languageName,
                        value: [
                          { displayName: cleanProduct.displayName }, // Fallback to original
                        ],
                        languageId: _id,
                      };
                    }
                  })
                );

                if (!cleanProduct.description || cleanProduct.description.toString().trim() === '') {
                  cleanProduct.description = cleanProduct.displayName || '';
                }
                // Add translations to the product update
                cleanProduct.translations = translations;
              }

            await this.productModel.findOneAndUpdate(
              { _id: existingProduct._id, deletedAt: null },
              cleanProduct, // This now contains merged attributes with smart removal
              { new: true }
            );

            const updatedProduct = await this.productModel
              .findById(existingProduct._id)
              .populate('regions', 'regionName')
              .lean();

            return {
              productName,
              displayName: cleanProduct.displayName, // Use updated displayName
              regions: updatedProduct.regions,
              isAdded: false,
              isUpdated: true,
              isFailed: false,
              identifierUsed: Object.keys(_availableIdentifiers).join(', '),
              translationsUpdated: displayNameChanged, // Flag to indicate if translations were updated
              masterChildRemoved: masterChildLogicTriggered // Only true when actual master-child logic was executed
            };
          } else {
            return {
              productName,
              displayName,
              regions: existingProduct.regions,
              isAdded: false,
              isUpdated: false,
              isFailed: false,
              identifierUsed: Object.keys(_availableIdentifiers).join(', ')
            };
          }
        } else {
          // Handle new product creation with translations
          const translations = await Promise.all(
            allLanguages.map(async ({ languageName, languageCode, _id }) => {
              try {
                // const [productNameTranslation, detailsTranslation] = await Promise.all([
                const [productNameTranslation] = await Promise.all([
                  translate.translate(displayName, languageCode),
                  // translate.translate(product.description, languageCode),
                ]);
                return {
                  languageName,
                  value: [
                    { displayName: productNameTranslation[0] },
                    // { description: detailsTranslation[0] },
                  ],
                  languageId: _id,
                };
              } catch (error) {
                console.error(` Translation failed for ${languageName}:`, error.message);
                return {
                  languageName,
                  value: [
                    { displayName: product.productName },
                    // { description: product.description },
                  ],
                  languageId: _id,
                };
              }
            })
          );

          // Clean the product object before creation
          const cleanProduct = { ...product };
          delete cleanProduct._availableIdentifiers;
          cleanProduct.translations = translations;

          const newProduct = await this.productModel.create(cleanProduct);

          const populatedProduct = await this.productModel
            .findById(newProduct._id)
            .populate('regions', 'regionName')
            .lean();

          return {
            productName,
            displayName,
            regions: populatedProduct.regions,
            isAdded: true,
            isUpdated: false,
            isFailed: false,
            identifierUsed: Object.keys(_availableIdentifiers).join(', ')
          };
        }
      }));

      // Process batch results
      batchResults.forEach((result, idx) => {
        if (result.isAdded) {
          newProductsCount++;

        } else if (result.isUpdated) {
          updatedProductsCount++;

        } else if (!result.isFailed) {
          duplicateProductsCount++;

        }

        allProducts.push(result);
      });
    }

    // Add failed products to allProducts array for frontend display
    const populatedRegions = await this.regionModel
      .find({ _id: { $in: [fallbackRegionId] } })
      .select('regionName')
      .lean();

    failedProducts.forEach((failedProduct, index) => {
      allProducts.push({
        productName: failedProduct.productName,
        displayName: failedProduct.productName,
        regions: populatedRegions,
        isAdded: false,
        isUpdated: false,
        isFailed: true,
        failureReason: failedProduct.reason,
        rowIndex: failedProduct.rowIndex
      });
    });

    return {
      newProductsCount,
      duplicateProductsCount,
      updatedProductsCount,
      failedProductsCount,
      allProducts,
      masterChildNotifications,
      unitValidationWarnings,
    };
  } catch (error) {
    throw error;
  }
}


// new


/* async documentSaveProducts(file: any, req: any) {
  const startTime = Date.now();
  console.log(' Process Started at:', new Date().toISOString());
  
  try {

  // ============= STEP 1: Excel Reading (Stream-based) =============
const excelStartTime = Date.now(); 
const workbook = XLSX.readFile(file.path);
 const sheetName = workbook.SheetNames[0]; 
 const worksheet = workbook.Sheets[sheetName]; 
 const worksheetData = XLSX.utils.sheet_to_json(worksheet, { range: 1, raw: false, defval: '' }); 
 if (worksheetData.length > 0) { worksheetData.splice(0, 1); } 
 const excelTime = Date.now() - excelStartTime; 
//  console.log( Excel Read Complete: ${worksheetData.length} rows in ${(excelTime / 1000).toFixed(2)}s);


    const exampleObject = req.body;

    // Helper functions remain same
    const fetchValueByHeader = (row, header) => {
      return row[header] || null;
    };

    const findUnitColumnForAttribute = (row, attributeName) => {
      const commonUnitMapping = {
        'Width': 'Width, Depth, Height (Unit)',
        'Depth': 'Width, Depth, Height (Unit)', 
        'Height': 'Width, Depth, Height (Unit)',
        'Height front': 'Height front/rear (Unit)',
        'Height rear': 'Height front/rear (Unit)',
        'Height (front)': 'Height front/rear (Unit)',
        'Height (rear)': 'Height front/rear (Unit)',
        'Legacy AC adapter tip size': 'Legacy AC adapter tip size (Unit)',
        'Weight': 'Weight (Unit)',
      };
      
      const commonUnitColumn = commonUnitMapping[attributeName];
      if (commonUnitColumn && row[commonUnitColumn]) {
        return row[commonUnitColumn];
      }
      
      const individualUnitColumn = `${attributeName} (Unit)`;
      if (row[individualUnitColumn]) {
        return row[individualUnitColumn];
      }
      
      return null;
    };

    const checkAttributesChangedDetailed = (existingAttributes, newAttributes) => {
      if ((!existingAttributes || existingAttributes.length === 0) && 
          (!newAttributes || newAttributes.length === 0)) {
        return false;
      }
      
      if ((!existingAttributes || existingAttributes.length === 0) && 
          newAttributes && newAttributes.length > 0) {
        return true;
      }
      
      if (existingAttributes && existingAttributes.length > 0 && 
          (!newAttributes || newAttributes.length === 0)) {
        return true;
      }
      
      if (existingAttributes.length !== newAttributes.length) {
        return true;
      }
      
      const existingMap = new Map();
      existingAttributes.forEach(attr => {
        if (attr.attributeName) {
          existingMap.set(attr.attributeName, attr.value);
        }
      });
      
      const newMap = new Map();
      newAttributes.forEach(attr => {
        if (attr.attributeName) {
          newMap.set(attr.attributeName, attr.value);
        }
      });
      
      for (const [attributeName, value] of existingMap) {
        if (!newMap.has(attributeName) || newMap.get(attributeName) !== value) {
          return true;
        }
      }
      
      for (const attributeName of newMap.keys()) {
        if (!existingMap.has(attributeName)) {
          return true;
        }
      }
      return false;
    };

    const hasCriticalChanges = (existingProduct, newProduct) => {
      const displayNameChanged = existingProduct.displayName !== newProduct.displayName;
      const attributesChanged = checkAttributesChangedDetailed(
        existingProduct.attributes || [], 
        newProduct.attributes || []
      );
      
      return {
        hasChanges: displayNameChanged || attributesChanged,
        displayNameChanged, 
        attributesChanged
      };
    };

    const smartMergeWithRemoval = (existingAttributes = [], newAttributes = [], exampleObject) => {
      const mappedAttributeNames = new Set();

      if (exampleObject.attributesArray && Array.isArray(exampleObject.attributesArray)) {
        exampleObject.attributesArray.forEach(attr => {
          try {
            const parsed = JSON.parse(attr);
            if (parsed.value) {
              mappedAttributeNames.add(parsed.value);
            }
          } catch (e) {
            console.error('Error parsing attribute:', attr);
          }
        });
      }

      const unmappedExistingAttributes = existingAttributes.filter(attr =>
        !mappedAttributeNames.has(attr.attributeName)
      );

      return [...unmappedExistingAttributes, ...newAttributes];
    };

    const getAvailableIdentifiers = (row, exampleObject) => {
      const identifiers: any = {};

      const productIdValue = fetchValueByHeader(row, exampleObject.ProductId || 'ProductId');
      if (productIdValue && productIdValue.toString().trim() !== '') {
        identifiers.ProductId = productIdValue.toString().trim();
      }

      const modelNumberValue = fetchValueByHeader(row, exampleObject.modelNumber || 'modelNumber');
      if (modelNumberValue && modelNumberValue.toString().trim() !== '') {
        identifiers.modelNumber = modelNumberValue.toString().trim();
      }

      const displayNameValue = fetchValueByHeader(row, exampleObject.displayName || 'displayName');
      if (displayNameValue && displayNameValue.toString().trim() !== '') {
        identifiers.displayName = displayNameValue.toString().trim();
      }

      const brandValue = fetchValueByHeader(row, exampleObject.brand || 'brand');
      if (brandValue && brandValue.toString().trim() !== '') {
        identifiers.brand = brandValue.toString().trim();
      }

      const modelValue = fetchValueByHeader(row, exampleObject.model || 'model');
      if (modelValue && modelValue.toString().trim() !== '') {
        identifiers.model = modelValue.toString().trim();
      }
      
      return identifiers;
    };

    // ============= STEP 2: Pre-fetch Data =============
    const prefetchStartTime = Date.now();
    console.log(` Starting data prefetch...`);
    
    const [allRegions, allUnits, regionData] = await Promise.all([
      this.regionModel.find({}).select('_id regionName').lean(),
      this.unitModel.find({}).select('_id name').lean(),
      this.regionModel
        .findById(req.body.region)
        .select('language')
        .populate({
          path: 'language',
          select: 'languageCode languageName _id',
        })
        .lean()
    ]);

    const prefetchTime = Date.now() - prefetchStartTime;
    console.log(` Data Prefetch Complete in ${(prefetchTime / 1000).toFixed(2)}s`);

    const regionMap = new Map();
    allRegions.forEach(region => {
      regionMap.set(region.regionName.toLowerCase(), region._id);
    });

    const supportedUnitsMap = new Map();
    allUnits.forEach(unit => {
      supportedUnitsMap.set(unit.name.toLowerCase(), unit);
    });

    const fallbackRegionId = req.body.region;
    const allLanguages: any = regionData.language;

    // ============= TRANSLATION CACHE SETUP =============
    const translationCache = new Map();
    const translate = new Translate({ key: process.env.GOOGLE_TRANSLATION_KEY });

    // Translation helper function with caching
    const getTranslations = async (displayName) => {
      const cacheKey = displayName.trim().toLowerCase();
      
      if (translationCache.has(cacheKey)) {
        console.log(`   Cache hit for: "${displayName}"`);
        return translationCache.get(cacheKey);
      }
      
      // console.log(`   Translating: "${displayName}"`);
      const translations = await Promise.all(
        allLanguages.map(async ({ languageName, languageCode, _id }) => {
          try {
            const [productNameTranslation] = await translate.translate(displayName, languageCode);
            return {
              languageName,
              value: [{ displayName: productNameTranslation[0] }],
              languageId: _id,
            };
          } catch (error) {
            console.error(`   Translation failed for ${languageCode}:`, error.message);
            return {
              languageName,
              value: [{ displayName: displayName }],
              languageId: _id,
            };
          }
        })
      );
      
      translationCache.set(cacheKey, translations);
      return translations;
    };

    // ============= STEP 3: Process Excel Data =============
    const processStartTime = Date.now();
    console.log(` Starting data processing...`);
    
    const createObjectsWithDynamicValues = (exampleObject, data) => {
      const validProducts = [];
      const failedProducts = [];
      const unitValidationWarnings = [];

      data.forEach((row, index) => {
        const availableIdentifiers = getAvailableIdentifiers(row, exampleObject);
        const identifierCount = Object.keys(availableIdentifiers).length;

        if (identifierCount === 0) {
          const productNameForFailed = fetchValueByHeader(row, exampleObject.productName || 'productName') ||
            fetchValueByHeader(row, 'ProductName') ||
            'Unknown Product';

          failedProducts.push({
            rowIndex: index + 2,
            reason: 'Missing all required identifiers',
            rowData: row,
            productName: productNameForFailed
          });
          return;
        }

        const newRowObject: any = {};
        const currentRowWarnings = [];

        for (const key in exampleObject) {
          const header = exampleObject[key];

          if (key === 'regions') {
            const sheetRegionName = fetchValueByHeader(row, 'Regions') ||
              fetchValueByHeader(row, 'regions') ||
              fetchValueByHeader(row, 'region') ||
              fetchValueByHeader(row, 'Region');

            if (sheetRegionName) {
              const regionId = regionMap.get(sheetRegionName.toString().toLowerCase());
              newRowObject[key] = regionId ? [regionId] : [fallbackRegionId];
            } else {
              newRowObject[key] = [fallbackRegionId];
            }

          } else if (key === 'category' || key === 'subcategory') {
            newRowObject[key] = exampleObject[key];
          } else if (key === 'attributesArray') {
            if (!Array.isArray(exampleObject.attributesArray)) {
              exampleObject.attributesArray = [exampleObject.attributesArray];
            }

            const newAttributes = exampleObject.attributesArray
              .map((attribute) => {
                const temp = JSON.parse(attribute);
                const value = fetchValueByHeader(row, temp.value);
                if (value) {
                  const unitValue = findUnitColumnForAttribute(row, temp.value);

                  if (unitValue && unitValue.toString().trim() !== '') {
                    const sheetUnitName = unitValue.toString().trim().toLowerCase();
                    const dbUnit = supportedUnitsMap.get(sheetUnitName);

                    if (dbUnit) {
                      temp.unit = {
                        _id: dbUnit._id,
                        name: dbUnit.name
                      };
                    } else {
                      currentRowWarnings.push({
                        attributeName: temp.value,
                        sheetUnit: unitValue,
                        defaultUnit: temp.unit?.name || 'N/A',
                        message: `Unit "${unitValue}" not found in database`
                      });
                    }
                  }

                  const attributeWithValue = { ...temp, value, attributeName: temp.value };
                  const convertedAttribute = this.convertSpecificAttributeUnits(
                    attributeWithValue, 
                    supportedUnitsMap
                  );
                  return convertedAttribute;
                }
                return null;
              })
              .filter(Boolean);

            if (newAttributes.length) {
              newRowObject.attributes = newAttributes;
            }

          } else if (key !== 'regions') {
            const value = fetchValueByHeader(row, header);
            if (key === 'description') {
              if (value && value.toString().trim() !== '') {
                newRowObject[key] = value;
              } else {
                const displayNameValue = fetchValueByHeader(row, exampleObject.displayName || 'displayName');
                newRowObject[key] = displayNameValue || '';
              }
            } else {
              newRowObject[key] = value || '';
            }
          }
        }

        // Generate displayName
        if (exampleObject.displayName) {
          const payloadDisplayName = fetchValueByHeader(row, exampleObject.displayName);
          if (payloadDisplayName) {
            newRowObject.displayName = payloadDisplayName;
          } else {
            const displayNameParts = [];
            if (row.icecat_product_name && row.manufacturerPartNumber) {
              if (row.brand) displayNameParts.push(row.brand);
              if (row.product_family) displayNameParts.push(row.product_family);
              displayNameParts.push(row.icecat_product_name);
              displayNameParts.push(`(${row.manufacturerPartNumber})`);
            } else {
              if (row.ProductName) displayNameParts.push(row.ProductName);
              if (row.ModelNumber) displayNameParts.push(`(${row.ModelNumber})`);
            }
            newRowObject.displayName = displayNameParts.join(' ');
          }
        } else {
          const displayNameParts = [];
          if (row.icecat_product_name && row.manufacturerPartNumber) {
            if (row.brand) displayNameParts.push(row.brand);
            if (row.product_family) displayNameParts.push(row.product_family);
            displayNameParts.push(row.icecat_product_name);
            displayNameParts.push(`(${row.manufacturerPartNumber})`);
          } else {
            if (row.ProductName) displayNameParts.push(row.ProductName);
            if (row.ModelNumber) displayNameParts.push(`(${row.ModelNumber})`);
          }
          newRowObject.displayName = displayNameParts.join(' ');
        }

        if (currentRowWarnings.length > 0) {
          unitValidationWarnings.push({
            rowIndex: index + 2,
            productName: fetchValueByHeader(row, exampleObject.productName || 'productName') || 'Unknown',
            modelNumber: fetchValueByHeader(row, exampleObject.modelNumber || 'modelNumber') || 
                        availableIdentifiers.modelNumber || '',
            warnings: currentRowWarnings
          });
        }

        let modelNumberText = row.manufacturerPartNumber || row.modelNumber || 
                             availableIdentifiers.modelNumber || '';
        newRowObject.familyName = newRowObject.displayName
          .replace(row.brand || '', '')
          .replace('(' + modelNumberText + ')', '')
          .trim();

        newRowObject._availableIdentifiers = availableIdentifiers;
        validProducts.push(newRowObject);
      });

      return { validProducts, failedProducts, unitValidationWarnings };
    };

    const { validProducts, failedProducts, unitValidationWarnings } = 
      createObjectsWithDynamicValues(exampleObject, worksheetData);
    
    const processTime = Date.now() - processStartTime;
    console.log(` Data Processing Complete: ${validProducts.length} valid in ${(processTime / 1000).toFixed(2)}s`);

    // =============  FIX 1: Optimized Product Matching with SINGLE Query =============
    const findExistingProduct = async (product) => {
      const { regions, _availableIdentifiers, brand, model, modelNumber, displayName } = product;
      
      const orConditions = [];
      const baseQuery = {
        regions: { $in: regions },
        deletedAt: null,
      };

      if (_availableIdentifiers.ProductId) {
        if (_availableIdentifiers.ProductId.match(/^[0-9a-fA-F]{24}$/)) {
          orConditions.push({ _id: new mongoose.Types.ObjectId(_availableIdentifiers.ProductId) });
        }
        orConditions.push({ ProductId: _availableIdentifiers.ProductId });
      }

      if (_availableIdentifiers.modelNumber) {
        orConditions.push({ modelNumber: _availableIdentifiers.modelNumber });
      }

      if (brand && brand.trim() !== '') {
        orConditions.push({ brand: brand.trim() });
      }

      if (model && model.trim() !== '') {
        orConditions.push({ model: model.trim() });
      }
      
      if (modelNumber && modelNumber.trim() !== '') {
        orConditions.push({ modelNumber: modelNumber.trim() });
      }
      
      if (displayName && displayName.trim() !== '') {
        orConditions.push({ displayName: displayName.trim() });
      }

      if (orConditions.length === 0) {
        return null;
      }

      try {
        const existingProduct = await this.productModel
          .findOne({
            ...baseQuery,
            $or: orConditions
          })
          .select('_id productName brand description model modelNumber sku attributes isMasterchild displayName regions')
          .lean()
          .exec();

        return existingProduct;
      } catch (error) {
        console.error(`Error searching product:`, error);
        return null;
      }
    };

    // =============  FIX 2: Reduced Batch Size + Aggressive Memory Cleanup =============
    const batchProcessStartTime = Date.now();
    console.log(`Starting batch processing...`);
    
    const BATCH_SIZE = 25;
    
    let newProductsCount = 0;
    let updatedProductsCount = 0;
    let duplicateProductsCount = 0;
    let failedProductsCount = failedProducts.length;
    const allProducts = [];
    const masterChildNotifications = [];

    const totalBatches = Math.ceil(validProducts.length / BATCH_SIZE);
    console.log(` Total Batches: ${totalBatches} (${BATCH_SIZE} products per batch)`);

    for (let i = 0; i < validProducts.length; i += BATCH_SIZE) {
      const batchNumber = Math.floor(i / BATCH_SIZE) + 1;
      const batchStartTime = Date.now();
      
      const batch = validProducts.slice(i, i + BATCH_SIZE);

      const batchResults = await Promise.allSettled(
        batch.map(async (product, productIndex) => {
          try {
            const { productName, regions, displayName, _availableIdentifiers } = product;

            const existingProduct = await findExistingProduct(product);
            
            if (existingProduct) {
              const tempProduct = { ...product };
              delete tempProduct.region;
              delete tempProduct.regions;
              delete tempProduct.category;
              delete tempProduct.subcategory;
              delete tempProduct._availableIdentifiers;

              Object.keys(tempProduct).forEach(key => {
                if (key === 'description') {
                  if (!tempProduct[key] || tempProduct[key].toString().trim() === '') {
                    tempProduct[key] = tempProduct.displayName || existingProduct.displayName || 
                                      existingProduct[key] || '';
                  }
                } else if (tempProduct[key] === '' || tempProduct[key] === null || 
                          tempProduct[key] === undefined) {
                  if (existingProduct[key] !== undefined && existingProduct[key] !== null) {
                    tempProduct[key] = existingProduct[key];
                  }
                }
              });
            
              const mergedAttributes = smartMergeWithRemoval(
                existingProduct.attributes,
                tempProduct.attributes,
                exampleObject
              );

              tempProduct.attributes = mergedAttributes;
              
              if (!tempProduct.description || tempProduct.description.toString().trim() === '') {
                tempProduct.description = tempProduct.displayName || existingProduct.displayName || '';
              }

              const tempExistingProduct = {
                productName: existingProduct.productName,
                brand: existingProduct.brand,
                description: existingProduct.description,
                model: existingProduct.model,
                modelNumber: existingProduct.modelNumber,
                sku: existingProduct.sku,
                attributes: mergedAttributes,
              };

              const hasDifference = !isEqual(tempProduct, tempExistingProduct);
              let masterChildLogicTriggered = false;
              
              if (hasDifference) {
                const criticalChanges = hasCriticalChanges(existingProduct, tempProduct);
                
                if (existingProduct.isMasterchild && criticalChanges.hasChanges) {
                  const productIdAsString = existingProduct._id.toString();

                  const masters = await this.mastersModel
                    .find({ ProductInfo: productIdAsString })
                    .select('_id keyword')
                    .lean();

                  if (masters && masters.length > 0) {
                    const masterIds = masters.map(master => master._id.toString());

                    await Promise.all(
                      masterIds.map(async (masterId) => {
                        await this.mastersModel.findByIdAndUpdate(
                          masterId,
                          {
                            $addToSet: { removedproduct: productIdAsString },
                            $pull: { ProductInfo: productIdAsString }
                          },
                          { new: true }
                        );
                      })
                    );

                    tempProduct.isMasterchild = false;
                    masterChildLogicTriggered = true;

                    if (this.emailService) {
                      const productName = tempProduct.displayName || tempProduct.productName || 'Unknown';
                      this.emailService.sendProductUpdateNotification(
                        existingProduct._id, 
                        productName, 
                        masterIds
                      ).catch(err => console.error('Email failed:', err));
                    }

                    const changeReasons = [];
                    if (criticalChanges.displayNameChanged) changeReasons.push('Display Name');
                    if (criticalChanges.attributesChanged) changeReasons.push('Attributes');

                    masterChildNotifications.push({
                      productName: existingProduct.productName,
                      masterCollectionName: masters[0]?.keyword || 'Unknown Collection',
                      message: `Product removed from master collection due to changes in: ${changeReasons.join(', ')}`,
                      changedFields: changeReasons,
                      productId: existingProduct._id,
                      masterIds: masterIds
                    });
                  } else {
                    tempProduct.isMasterchild = false;
                    masterChildLogicTriggered = true;
                  }
                } else {
                  tempProduct.isMasterchild = existingProduct.isMasterchild;
                }

                const cleanProduct = { ...tempProduct };
                const displayNameChanged = existingProduct.displayName !== cleanProduct.displayName;

                // SOLUTION 5: Only Translate Changed Display Names + Cache-First
                if (displayNameChanged && cleanProduct.displayName) {
                  const cacheKey = cleanProduct.displayName.trim().toLowerCase();
                  let translations;

                  if (translationCache.has(cacheKey)) {
                    // console.log(`   [Cache Hit] Using cached translation for: "${cleanProduct.displayName}"`);
                    translations = translationCache.get(cacheKey);
                  } else {
                    // console.log(`   [Translating] New displayName: "${cleanProduct.displayName}"`);
                    translations = await getTranslations(cleanProduct.displayName);
                  }

                  cleanProduct.translations = translations;

                  if (!cleanProduct.description || cleanProduct.description.toString().trim() === '') {
                    cleanProduct.description = cleanProduct.displayName || '';
                  }
                }

                await this.productModel.findOneAndUpdate(
                  { _id: existingProduct._id, deletedAt: null },
                  cleanProduct,
                  { new: true }
                ).lean();

                const updatedProduct = await this.productModel
                  .findById(existingProduct._id)
                  .select('regions displayName')
                  .populate('regions', 'regionName')
                  .lean();

                return {
                  productName,
                  displayName: cleanProduct.displayName,
                  regions: updatedProduct.regions,
                  isAdded: false,
                  isUpdated: true,
                  isFailed: false,
                  identifierUsed: Object.keys(_availableIdentifiers).join(', '),
                  translationsUpdated: displayNameChanged,
                  masterChildRemoved: masterChildLogicTriggered
                };
              } else {
                return {
                  productName,
                  displayName,
                  regions: existingProduct.regions,
                  isAdded: false,
                  isUpdated: false,
                  isFailed: false,
                  identifierUsed: Object.keys(_availableIdentifiers).join(', ')
                };
              }
            } else {
              // New product creation - CACHE-FIRST
              const cacheKey = displayName.trim().toLowerCase();
              let translations;

              if (translationCache.has(cacheKey)) {
                console.log(`   [Cache Hit - New Product] Using cached translation for: "${displayName}"`);
                translations = translationCache.get(cacheKey);
              } else {
                console.log(`   [Translating - New Product] New displayName: "${displayName}"`);
                translations = await getTranslations(displayName);
              }

              const cleanProduct = { ...product };
              delete cleanProduct._availableIdentifiers;
              cleanProduct.translations = translations;

              const newProduct = await this.productModel.create(cleanProduct);

              const populatedProduct = await this.productModel
                .findById(newProduct._id)
                .select('regions displayName')
                .populate('regions', 'regionName')
                .lean();

              return {
                productName,
                displayName,
                regions: populatedProduct.regions,
                isAdded: true,
                isUpdated: false,
                isFailed: false,
                identifierUsed: Object.keys(_availableIdentifiers).join(', ')
              };
            }
          } catch (error) {
            console.error(`Product ${i + productIndex + 1} error:`, error.message);
            throw error;
          }
        })
      );

      // Process batch results
      batchResults.forEach((result, idx) => {
        if (result.status === 'fulfilled') {
          const data = result.value;
          if (data.isAdded) newProductsCount++;
          else if (data.isUpdated) updatedProductsCount++;
          else if (!data.isFailed) duplicateProductsCount++;
          allProducts.push(data);
        } else {
          console.error(` Product ${i + idx + 1} failed:`, result.reason?.message || result.reason);
          failedProductsCount++;
        }
      });

      const batchTime = Date.now() - batchStartTime;
      const elapsedTime = Date.now() - startTime;
      console.log(` Batch ${batchNumber}/${totalBatches} (${i + 1}-${Math.min(i + BATCH_SIZE, validProducts.length)}/${validProducts.length}) | Batch: ${(batchTime / 1000).toFixed(2)}s | Total: ${(elapsedTime / 1000).toFixed(2)}s`);
      console.log(`   Translation Cache Size: ${translationCache.size} entries`);
      
      if (batchNumber % 2 === 0) {
        const cacheSize = translationCache.size;
        translationCache.clear();
        console.log(`   Translation Cache cleared (had ${cacheSize} entries)`);
        
        if (global.gc) {
          global.gc();
          console.log(` GC triggered after batch ${batchNumber}`);
        }
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }

    const batchProcessTime = Date.now() - batchProcessStartTime;
    console.log(` All Batches Complete in ${(batchProcessTime / 1000).toFixed(2)}s`);
    console.log(` Final Translation Cache Size: ${translationCache.size} entries`);

    translationCache.clear();
    console.log(` Translation Cache cleared at completion`);

    // ============= STEP 6: Add Failed Products =============
    const populatedRegions = await this.regionModel
      .find({ _id: { $in: [fallbackRegionId] } })
      .select('regionName')
      .lean();

    failedProducts.forEach((failedProduct) => {
      allProducts.push({
        productName: failedProduct.productName,
        displayName: failedProduct.productName,
        regions: populatedRegions,
        isAdded: false,
        isUpdated: false,
        isFailed: true,
        failureReason: failedProduct.reason,
        rowIndex: failedProduct.rowIndex
      });
    });

    const totalTime = Date.now() - startTime;
    const totalMinutes = totalTime / 60000;
    const totalSeconds = totalTime / 1000;
    
    console.log(`\n${'='.repeat(60)}`);
    console.log(` PROCESS COMPLETE`);
    console.log(`${'='.repeat(60)}`);
    console.log(`  Total Time: ${totalSeconds.toFixed(2)}s (${totalMinutes.toFixed(2)} min)`);
    console.log(` Records Processed: ${validProducts.length + failedProducts.length}`);
    console.log(` Average Time/Record: ${(totalTime / (validProducts.length + failedProducts.length)).toFixed(2)}ms`);
    console.log(` New Products: ${newProductsCount}`);
    console.log(` Updated Products: ${updatedProductsCount}`);
    console.log(` Duplicate Products: ${duplicateProductsCount}`);
    console.log(` Failed Products: ${failedProductsCount}`);
    console.log(`${'='.repeat(60)}\n`);
   
    return {
      newProductsCount,
      duplicateProductsCount,
      updatedProductsCount,
      failedProductsCount,
      allProducts,
      masterChildNotifications,
      unitValidationWarnings,
      performanceMetrics: {
        totalTime: `${totalSeconds.toFixed(2)}s (${totalMinutes.toFixed(2)} min)`,
        recordsProcessed: validProducts.length + failedProducts.length,
        averageTimePerRecord: `${(totalTime / (validProducts.length + failedProducts.length)).toFixed(2)}ms`
      }
    };
  } catch (error) {
    console.error(' CRITICAL ERROR:', error);
    throw error;
  }
} */

 
convertSpecificAttributeUnits(attribute, supportedUnitsMap) {
  
  const originalAttributeName = attribute.attributeName || attribute.name || attribute.fieldName;
  
 
  if (!originalAttributeName) {
    // console.log(`  No attribute name found for conversion check`);
    return attribute;
  }
  
  const attributeFieldName = originalAttributeName.toLowerCase();
  const currentNumericValue = parseFloat(attribute.value);
  
  // Check if the value is a valid number
  if (isNaN(currentNumericValue)) {
    // console.log(`  Invalid numeric value for attribute ${originalAttributeName}: ${attribute.value}`);
    return attribute;
  }

  

  // Check if attribute needs conversion
  const dimensionAttributes = ['width', 'height', 'depth' , 'Height (front)' ,'Height (rear)'];
  const weightAttributes = ['weight'];

  if (dimensionAttributes.includes(attributeFieldName)) {
 

    // Check if current unit is meter, metres, centimeter, or cm
    const currentUnitName = attribute.unit?.name?.toLowerCase();
    let convertedValue;
    let conversionApplied = false;

    if (currentUnitName === 'meter' || currentUnitName === 'metres' || currentUnitName === 'm') {
     
      // Convert meter to millimeter (1 meter = 1000 millimeters)
      convertedValue = currentNumericValue * 1000;
      conversionApplied = true;
    } else if (currentUnitName === 'centimeter' || currentUnitName === 'centimeters' || currentUnitName === 'cm') {
    
      // Convert centimeter to millimeter (1 centimeter = 10 millimeters)
      convertedValue = currentNumericValue * 10;
      conversionApplied = true;
    }

    if (conversionApplied) {
      // Find millimeter unit in database
      const millimeterUnit = supportedUnitsMap.get('millimeter') ||
        supportedUnitsMap.get('millimeters') ||
        supportedUnitsMap.get('mm');

      if (millimeterUnit) {
        

        return {
          ...attribute,
          value: convertedValue.toString(),
          unit: {
            _id: millimeterUnit._id,
            name: millimeterUnit.name
          }
        };
      } else {
        // console.log(` Millimeter unit not found in database, keeping original unit`);
      }
    } else {
      // console.log(` No conversion needed for ${originalAttributeName} (current unit: ${currentUnitName})`);
    }
  }

  if (weightAttributes.includes(attributeFieldName)) {
    

    // Check if current unit is gram
    const currentUnitName = attribute.unit?.name?.toLowerCase();
    if (currentUnitName === 'gram' || currentUnitName === 'grams' || currentUnitName === 'g') {
     

      // Convert gram to kilogram (1000 grams = 1 kilogram)
      const convertedValue = currentNumericValue / 1000;

      // Find kilogram unit in database
      const kilogramUnit = supportedUnitsMap.get('kilogram') ||
        supportedUnitsMap.get('kilograms') ||
        supportedUnitsMap.get('kg');

      if (kilogramUnit) {
       

        return {
          ...attribute,
          value: convertedValue.toString(),
          unit: {
            _id: kilogramUnit._id,
            name: kilogramUnit.name
          }
        };
      } else {
        // console.log(` Kilogram unit not found in database, keeping original unit`);
      }
    } else {
      // console.log(` No conversion needed for ${originalAttributeName} (current unit: ${currentUnitName})`);
    }
  }

  
  
  return attribute;
}


  // Extract master-child logic to a separate service method
   async handleMasterChildLogic(productId: string, modelNumber: string, productName: string) {
    const masterChildInfo = {
      isHandled: false,
      productName: '',
      masterCollections: []
    };

    const productToCheck = await this.productModel.findOne({
      _id: productId,
      modelNumber: modelNumber,
      productName: productName
    }).lean();

    if (!productToCheck || !productToCheck.isMasterchild) return masterChildInfo;

    const masterCollections = await this.mastersModel.find({
      ProductInfo: { $in: [productId, productId.toString()] },
      deletedAt: null
    }).select('_id keyword').lean();

    if (masterCollections.length > 0) {
      await Promise.all(masterCollections.map(async master => {
        // For mastersModel updates - if mastersModel has sharding keys, include them
        // For now, assuming mastersModel doesn't have sharding constraints
        await this.mastersModel.updateOne(
          { _id: master._id },
          {
            $pull: { ProductInfo: { $in: [productId, productId.toString()] } },
            $addToSet: { removedproduct: productId.toString() }
          }
        );

        masterChildInfo.masterCollections.push({
          id: master._id,
          name: master.keyword
        });
      }));

      masterChildInfo.isHandled = true;
      masterChildInfo.productName = productToCheck.productName || productToCheck.displayName || 'Unknown Product';

      // Update product with sharding key in filter
      await this.productModel.findOneAndUpdate(
        {
          _id: productId,
          modelNumber: modelNumber,
          productName: productName
        },
        { isMasterchild: false }
      );
    }

    return masterChildInfo;
  }



  async convertSpecificationUsingPreviousUnit(req: any) {
    const params = req.body;
    const propmt = `Given the following object:\n${JSON.stringify(
      params,
    )}\n\nconvert the previousUnit.name to currentUnit.name with previousValue and Return a response in json-format with existing object.`;
    const completion = await this.openai.chat.completions.create({
      messages: [{ role: 'system', content: propmt }],
      response_format: { type: 'json_object' },
      model: 'gpt-4-turbo-preview',
    });
    //let resData = completion.choices[0].message.content? JSON.parse(completion.choices[0].message.content) : {};
    //params.convertedValue = resData.convertedValue
    return completion.choices[0].message.content
      ? JSON.parse(completion.choices[0].message.content)
      : params;
  }


  // ... existing code ...

  async documentSaveProduct(file: any, req: any, saveToDbFlag: any) {
    // Replace 'your_file.xlsx' with the path to your Excel file
    const workbook = XLSX.readFile(file.path);

    const sheetName = workbook.SheetNames[0]; // Assuming you want to read the first sheet

    // Get worksheet data as an array of objects
    let worksheetData: any;
    worksheetData = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

    // Filter the worksheet data by brand if the flag is false and a brand is provided
    if (!saveToDbFlag) {
      if (req.body.brand && req.body.singleScrapCheck) {
        worksheetData = worksheetData.filter((product) => {
          return (
            product?.Brand &&
            product.Brand.toLowerCase() === req.body.brand.toLowerCase()
          );
        });
      }
    }

    const regionData = await this.regionModel
      .find({ _id: req.body.regions })
      .select('regionName')
      .lean();

    let newProductCount = 0;
    let duplicateProductCount = 0;
    const allProducts = [];
    const notFountProducts = [];

    if (!Array.isArray(req.body.attributesArray)) {
      req.body.attributesArray = [req.body.attributesArray];
    }

    // req.body.attributesArray = req.body.attributesArray.map((attr) =>
    //   JSON.parse(attr),
    // );

    req.body.attributesArray = req.body.attributesArray.map((attr) => {
      // Check if attr is already an object
      if (typeof attr === 'object' && attr !== null) {
        return attr; // Return the object as-is
      } else {
        try {
          // Otherwise, parse attr assuming it's a JSON string
          return JSON.parse(attr);
        } catch (error) {
          console.error(`Error parsing JSON: ${attr}`, error);
          // Handle parsing error, e.g., skip invalid entries or throw an error
          throw new Error(`Invalid JSON in attributesArray: ${attr}`);
        }
      }
    });
    for (const notebook of worksheetData) {
      // const brand = req.body.brand;
      const brand = `${notebook['Brand']}`.toLowerCase();
      // console.log('brand', brand);
      req.body.brand = brand;
      const brandProperties: any = await this.getBrandProperties(
        brand,
        notebook,
      );

      let searchResult: any = await this.searchIceCatAPI(
        brandProperties.modelNumber,
        req,
        brandProperties.partNumber,
        brandProperties.productName,
        brandProperties.modelNumberForIncludes,
      );
      // console.log('searchResult', searchResult);
      if (searchResult === null) {
        // Check if brand supports hp and isStopScraping is false
        if (saveToDbFlag) {
          const isStopScraping = await this.checkScrapperCheck(brand);
          if (isStopScraping) {
            // console.log(
            //   `${brand} brand is flagged for stopping scraping. Skipping.`,
            // );
            continue; // Skip to next iteration of the loop
          }
        }

        if (brandProperties.hpManufacturerSide) {

          const hPmanufacturerSearch = await this.getProductIcecatBulk(
            brandProperties.hpManufacturerSide,
            brand,
          );

          if (hPmanufacturerSearch && hPmanufacturerSearch.length > 0) {
            req.body.productName = hPmanufacturerSearch[0]?.product_id;
            searchResult = await this.getProductDataFromScrap(
              req,
              saveToDbFlag,
            );
            // Parse the stringified JSON objects in the attributes array
            // searchResult.attributes = searchResult.attributes.map((attr) =>
            //   JSON.parse(attr)
            // );

            if (searchResult) {
              this.updateSearchResult(searchResult, req);
            }
          }
        }
      }

      if (saveToDbFlag) {
        if (searchResult) {
          // searchResult.attributes = searchResult.attributes.map((attr) =>
          //   JSON.parse(attr),
          // );
          // console.log('Go to DB');
          const existingProduct = await this.findExistingProduct(searchResult);

          if (existingProduct) {
            duplicateProductCount++;

            allProducts.push({
              searchResult,
              regions: existingProduct.regions,
              isAdded: false,
              message: 'Duplicate product found',
            });
          } else {
            const newProduct = await this.productModel.create(searchResult);
            const newProductData = await this.getProductById(newProduct._id);
            newProductCount++;

            allProducts.push({
              searchResult,
              regions: newProductData.regions,
              isAdded: true,
              message: 'Product sucessfully added',
            });
          }
        } else {
          duplicateProductCount++;

          notFountProducts.push({
            searchResult: { modelNumber: brandProperties.productName },
            regions: regionData,
            isAdded: false,
            message: 'Product not found',
          });
        }
      }
      // Check if isStopScraping is true and update the scraping table accordingly
      // Update scraping table if necessary
      if (searchResult && searchResult.isStopScraping && brand) {
        try {
          await this.updateScrapperCheck(searchResult, brand);
        } catch (error) {
          console.error('Error updating scrapper check:', error);
          // Handle error if needed
        }
      }

      // console.log('Next Product Check');
    }
    // console.log('Done');
    // Delete the file from the directory
    if (saveToDbFlag) {
      fs.unlinkSync(file.path);
    }

    // Send the array in the response
    return {
      newProductCount,
      duplicateProductCount,
      allProducts,
      notFountProducts,
    };
  }

  async updateScrapperCheck(searchResult, brand) {
    const MongoClient = require('mongodb').MongoClient;
    const url = process.env.DB;
    const dbName = 'test';

    try {
      const client = await MongoClient.connect(url);

      const db = client.db(dbName);
      await db.collection('scrappercheck').updateOne(
        { brand: brand },
        {
          $set: {
            isStopScraping: searchResult.isStopScraping,
            lastCheck: new Date(),
          },
        },
        { upsert: true },
      );

      client.close();
    } catch (err) {
      console.error('Failed to connect to MongoDB:', err);
      throw err;
    }
  }

  async checkScrapperCheck(brand) {
    const MongoClient = require('mongodb').MongoClient;
    const url = process.env.DB;
    const dbName = 'test';

    try {
      const client = await MongoClient.connect(url, {
        useNewUrlParser: true,
        useUnifiedTopology: true,
      });

      const db = client.db(dbName);
      const collection = db.collection('scrappercheck');

      const result = await collection.findOne({ brand: brand });

      if (result) {
        return result.isStopScraping;
      } else {
        return false; // Default to false if no record found
      }
    } catch (err) {
      throw err; // Handle or propagate the error as needed
    }
  }

  async checkScraping(
    testFilePath: string,
    testRequest: any,
    saveToDbFlag: any,
  ): Promise<any> {
    try {
      const file = { path: testFilePath };

      // Call the documentSaveProduct with the saveToDb flag set to false
      await this.documentSaveProduct(file, testRequest, saveToDbFlag);

      // Fetch data from the scraperCheck table
      const scraperCheckData = await this.fetchScraperCheckData();

      return scraperCheckData;
    } catch (error) {
      console.log(error);
      return { success: false, error: error.message };
    }
  }

  async fetchScraperCheckData() {
    try {
      const MongoClient = require('mongodb').MongoClient;
      const url = process.env.DB;
      const dbName = 'test';

      const client = await MongoClient.connect(url, {
        useNewUrlParser: true,
        useUnifiedTopology: true,
      });
      const db = client.db(dbName);

      const scraperCheckData = await db
        .collection('scrappercheck')
        .find({})
        .toArray();

      const totalCount = scraperCheckData.length;

      client.close();

      return {
        data: scraperCheckData,
        totalCount: totalCount
      };
    } catch (error) {
      console.error('Error fetching scraperCheck data:', error);
      throw new Error('Failed to fetch scraperCheck data');
    }
  }

  async updateScraperCheckStatus(_id: string, status: boolean) {
    try {
      const MongoClient = require('mongodb').MongoClient;
      const url = process.env.DB;
      const dbName = 'test';

      const client = await MongoClient.connect(url, {
        useNewUrlParser: true,
        useUnifiedTopology: true,
      });
      const db = client.db(dbName);

      const result = await db.collection('scrappercheck').updateOne(
        { _id: new ObjectId(_id) }, // Assuming _id is a valid MongoDB ObjectId
        { $set: { isStopScraping: status } },
      );

      client.close();

      if (result.modifiedCount === 1) {
        return { success: true, message: '' };
      } else {
        return { success: false, message: 'No document found or updated' };
      }
    } catch (error) {
      console.error('Error updating scraperCheck status:', error);
      throw new Error('Failed to update scraperCheck status');
    }
  }



  async productSearch(searchparams: string): Promise<any> {
    try {
      // Create a regex pattern for case-insensitive search

      const searchRegex = new RegExp(searchparams, 'i');

      // Create a proper query object that searches in multiple fields
      const query = {
        $or: [
          { productName: searchRegex },
          { modelNumber: searchRegex },
          { brand: searchRegex }
        ]
      };


      const projection = {
        productName: 1,
        modelNumber: 1,

        _id: 1,

        // createdAt: 0,
        // updatedAt: 0

      };


      // Use the query object with find()

      const products = await this.productModel.find(query, projection);



      return products;
    } catch (error) {
      console.error("Search error:", error);
      throw new HttpException(
        'Failed to fetch products',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }


  async getAllBrand(limit: number = 100) {
    try {

      const filePath = path.join(process.cwd(), 'BrandData', 'topBrands.json');



      const fileData = fs.readFileSync(filePath, 'utf8');



      const data = JSON.parse(fileData);


      const brandNames = data.brandName || [];
      // console.log(brandNames, "brandName")


      const formattedBrands = brandNames
        .filter(name => name && name.trim() !== '')
        .slice(0, limit)
        .map(name => ({ brandName: name }));

      return formattedBrands;
    } catch (error) {
      console.error('Error reading brand data from file:', error);
      return [];
    }
  }

  @Cron('0 1 * * *')
  async handleCron() {
    this.logger.log(' Running scheduled job at 1:00 AM');
    try {
      const result = await this.updateData();
      this.logger.log(` Scheduled job completed successfully: ${result}`);
    } catch (error) {
      this.logger.error(` Scheduled job failed: ${error.message}`);
    }
  }

  async updateData(): Promise<string> {
    this.logger.log(' updateData started');

    try {
      if (!this.productModel) {
        throw new Error('Model is not available');
      }


      const topBrands = await this.productModel.aggregate([
        { $group: { _id: '$brand', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 100 }
      ]);

      const brandNames = topBrands.map(b => b._id);


      const outputPath = path.join(process.cwd(), 'BrandData/topBrands.json');
      const dirPath = path.dirname(outputPath);
      if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
      }

      fs.writeFileSync(outputPath, JSON.stringify({ brandName: brandNames }, null, 2));

      this.logger.log(` Top 100 brands saved to ${outputPath}`);
      return `Saved ${brandNames.length} brand names`;
    } catch (error) {
      this.logger.error(` Error updating top brands: ${error.message}`, error.stack);
      throw error;
    }
  }

  async findBrandByKeyword(keyword: string) {
    const lowercaseKeyword = keyword.toLowerCase(); // Convert keyword to lowercase

    for (const [brand, series] of Object.entries(BRAND_SERIES_MAP_LISTS)) {
      if (series.some(seriesName => lowercaseKeyword.includes(seriesName.toLowerCase()))) {
        return brand;
      }
    }
    return null; // Return null if no match is found
  }
}

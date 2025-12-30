import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Product, ProductDocument } from 'src/products/products.schema';
import { Icecat, IcecatDocument } from './icecat.schema';
import { Model } from 'mongoose';
import { formatDate } from 'src/services/common.services';
import { Types } from 'mongoose';
import * as ShopifyClient from 'shopify-api-node';
import { Region, RegionDocument } from 'src/regions/regions.schema';
import { Accessory, AccessoryDocument } from 'src/accessory/accessory.schema';
import { Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { subcategory, subcategoryDocument } from 'src/subcategories/subcategories.schema';
import * as zlib from 'zlib';
import * as xml2js from 'xml2js';
import cheerio from 'cheerio';
import * as puppeteer from 'puppeteer';
import OpenAI from 'openai';
import axios from 'axios';
import * as fs from 'fs';
const pdf = require('pdf-parse');
const util = require('util');
const exec = util.promisify(require('child_process').exec);
const path = require('path');
import { Language, LanguageDocument } from 'src/language/language.schema';
const { Translate } = require('@google-cloud/translate').v2;
import { Translate as TranslateType } from '@google-cloud/translate/build/src/v2';
import * as mongoose from 'mongoose';
import { Retailer, RetailerDocument } from 'src/retailers/retailers.schema';
import { Pages, PagesDocument } from 'src/pages/pages.schema';
import * as XLSX from 'xlsx';
import { BlobServiceClient, BlockBlobClient } from '@azure/storage-blob';
require('dotenv').config();
import { MongoClient, ObjectId } from 'mongodb';
import { text } from 'stream/consumers';
import * as nodemailer from 'nodemailer';
import { Transporter, SentMessageInfo } from 'nodemailer';
import { Category, CategoryDocument } from '.././categories/categories.schema';

@Injectable()
export class IcecatService {
    private readonly logger = new Logger(IcecatService.name);
    private readonly openai: OpenAI;
    private translate: typeof TranslateType;
    azureConnection = process.env.CONNECTION_STRING;
    containerName = process.env.CONTAINER_NAME;
    constructor(
        @InjectModel(Icecat.name) private icecatModel: Model<IcecatDocument>,
        @InjectModel(Product.name) private productModel: Model<ProductDocument>,
        @InjectModel(subcategory.name) private subcategoryModel: Model<subcategoryDocument>,
        @InjectModel(Language.name) private languageModel: Model<LanguageDocument>,
        @InjectModel(Category.name)
        private readonly categoryModle: Model<CategoryDocument>,
    ) {
        this.initMailer().catch((e) => this.logger.error('Mailer init failed', e));
        this.translate = Translate;
    }

    private readonly ICECAT_USERNAME = process.env.ICECAT_USERNAME;
    private readonly ICECAT_PASSKEY = process.env.ICECAT_PASSKEY;
    private readonly ICECAT_PASSWORD = process.env.ICECAT_PASSWORD;
    private readonly DAILY_INDEX_URL = process.env.ICECAT_DAILY_INDEX_URL || 'https://data.icecat.biz/export/level4/EN/daily.index.xml.gz';
    private readonly TARGET_CATEGORY_IDS = process.env.ICECAT_TARGET_CATEGORY_IDS?.split(',') || ['151', '222', '897'];
    private readonly REGION_ID = process.env.ICECAT_REGION_ID || '66e9231a6881e7092fcf91f2';

    private async getCategoryMappings() {
        const mappings: { [key: string]: { category: string; subcategory: string } } = {};
        const categoryMappings = [
            { icecatId: '151', categoryName: 'laptop', subcategoryName: 'laptop default' },
            { icecatId: '222', categoryName: 'monitor', subcategoryName: 'monitor default' },
            { icecatId: '897', categoryName: 'tablets', subcategoryName: 'tablet default' },
        ];

        for (const mapping of categoryMappings) {
            const category = await this.categoryModle.findOne({ categoryName: mapping.categoryName }).exec();
            const subcategory = await this.subcategoryModel.findOne({ subcategoryName: mapping.subcategoryName }).exec();

            if (category && subcategory) {
                mappings[mapping.icecatId] = {
                    category: category._id.toString(),
                    subcategory: subcategory._id.toString(),
                };
            } else {
                this.logger.error(`Failed to find category or subcategory for icecatId ${mapping.icecatId}`);
            }
        }

        return mappings;
    }

    private readonly ALLOWED_ATTRIBUTES_FOR_CATEGORY_222 = [
        'AC input voltage',
        'AC adapter power',
        'Charging port type',
        'Display diagonal',
        'ASPECT RATIO',
        'Touchscreen',
        'Display resolution',
        'DisplayPorts quantity',
        'HDMI ports quantity',
        'Cable lock slot',
        'Cable lock slot type (1)',
        'Cable lock slot type (2)',
        'AC input frequency',
        'Bezel width (bottom)',
        'Bezel width (side)',
        'Bezel width (top)',
        'Built-in USB hub',
        'Built-in camera',
        'Built-in speaker(s)',
        'Depth (without stand)',
        'DisplayPort version',
        'HDMI',
        'HDMI version',
        'Height (without stand)',
        'Number of upstream ports',
        'Panel mounting interface',
        'Power consumption (max)',
        'Power consumption (off)',
        'Power consumption (standby)',
        'Power consumption (typical)',
        'USB hub version',
        'VESA mounting',
        'VGA (D-Sub) ports quantity',
        'USB Type-A downstream ports quantity',
    ];

    private readonly ALLOWED_ATTRIBUTES_FOR_CATEGORY_151 = [
        'AC adapter power',
        'Charging port type',
        'DC-in jack',
        'USB-C PD',
        'USB-C Voltage',
        'AC input voltage',
        'Legacy AC adapter tip size',
        'Legacy Power Tip',
        'Display diagonal',
        'Display resolution',
        'ASPECT RATIO',
        'Touchscreen',
        'DisplayPorts quantity',
        'HDMI ports quantity',
        'DVI port',
        'Cable lock slot',
        'Cable lock slot type (1)',
        'Cable lock slot type (2)',
        'Universal',
        'Number of USB-A Ports',
        'USB 3.2 GEN 2 (3.1 GEN 2) TYPE-A PORTS QUANTITY',
        'USB 3.2 Gen 1 (3.1 Gen 1) Type-A ports quantity',
        'USB 2.0 Type-A Ports Quantity',
        'USB 2.0 ports quantity',
        'Number of USB-C Ports',
        'USB 2.0 Type-C Ports',
        'USB 3.2 GEN 1 (3.1 GEN 1) TYPE-C PORTS QUANTITY',
        'USB 3.2 Gen 2 (3.1 Gen 2) Type-C ports quantity',
        'DisplayPort Alt Mode Type-C Ports',
        'Thunderbolt 3 Type-C Ports',
        'Thunderbolt 4 Type-C Ports',
        'USB4 Type-C ports',
        'Thunderbolt 5 Type C Ports',
        'Combo headphone/mic port',
        'Ethernet LAN (RJ-45) ports',
        'Wi-Fi',
        'Wi-Fi standards',
        'Bluetooth',
        'Width',
        'Depth',
        'Height',
        'Weight',
        'Form factor',
        'Front camera',
        'Front camera resolution',
        'Height (rear)',
        'AC input frequency',
        'Height (front)',
    ];

    private readonly SPECIFIC_UNIT_ATTRIBUTES = [
        { attributeName: 'Width', Unit: 'Millimeter' },
        { attributeName: 'Depth', Unit: 'Millimeter' },
        { attributeName: 'Height', Unit: 'Millimeter' },
    ];

    private transporter!: Transporter;

    async onModuleInit() {
        await this.initMailer();
    }

    private async initMailer() {
        const account = await nodemailer.createTestAccount();
        this.transporter = nodemailer.createTransport({
            host: process.env.MAIL_HOST,
            port: Number(process.env.MAIL_PORT),
            secure: process.env.MAIL_SECURE === 'true',
            auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASS },
        });
    }

    private mapAttributeName(originalName: string): string {
        if (originalName === 'USB Type-C charging port') {
            return 'Charging port type';
        }
        if (originalName === 'Aspect ratio' || originalName === 'Native aspect ratio') {
            return 'ASPECT RATIO';
        }
        if (originalName === 'USB Power Delivery (USB PD)') {
            return 'USB-C PD';
        }
        if (originalName === 'Thunderbolt 4 ports quantity') {
            return 'Thunderbolt 4 Type-C Ports';
        }
        if (originalName === 'USB Type-C DisplayPort Alternate Mode') {
            return 'DisplayPort Alt Mode Type-C Ports';
        }
        return originalName;
    }

    private async getSubcategoryWithAttributes(subcategoryId: string): Promise<any> {
        try {
            const subcategoryFound = await this.subcategoryModel
                .findById(subcategoryId)
                .populate({
                    path: 'supportedAttributes',
                    populate: {
                        path: 'supportedUnits',
                    },
                })
                .exec();
            return subcategoryFound;
        } catch (error) {
            console.error('Error fetching subcategory:', error);
            return null;
        }
    }

    private async exportToExcel(products: any[]): Promise<string> {
        try {
            const wb = XLSX.utils.book_new();
            const ws = XLSX.utils.json_to_sheet(products.map(product => ({
                'Icecat Ref. Number': product.icecatReferenceNumber,
                'Title': product.Title,
                'Brand': product.brand,
                'Model Number': product.modelNumber,
                'Product Name': product.ProductName,
                'Category ID': product.CategoryID,
                'Category Name': product.CategoryName,
                'Product Family': product.ProductFamily,
                'Status': product.status,
                'Created At': product.createdAt ? new Date(product.createdAt).toLocaleString() : '',
                'Updated At': product.updatedAt ? new Date(product.updatedAt).toLocaleString() : ''
            })));
            XLSX.utils.book_append_sheet(wb, ws, 'Icecat Products');
            const today = new Date().toISOString().split('T')[0];
            const filePath = path.join(__dirname, `../temp/icecat_products_${today}.xlsx`);
            const dirPath = path.dirname(filePath);
            if (!fs.existsSync(dirPath)) {
                fs.mkdirSync(dirPath, { recursive: true });
            }
            XLSX.writeFile(wb, filePath);
            console.log(`Excel file created successfully at: ${filePath}`);
            return filePath;
        } catch (error: any) {
            console.error('Error creating Excel file:', error.message);
            throw error;
        }
    }

    private async sendIcecatCompletionEmail(products: any[]) {
        if (!this.transporter) {
            this.logger.error('Mailer not initialized!');
            throw new Error('Mailer transporter is not initialized.');
        }
        try {
            const excelPath = await this.exportToExcel(products);
            const excelFilename = path.basename(excelPath);
            const categoryStats = this.getCategoryStats(products);
            const today = new Date().toLocaleDateString();
            const emailText = `
Dear Team,

The Icecat data synchronization for ${today} has been completed successfully.

Summary:
- Total Products Processed: ${products.length}
${categoryStats.map(stat => `- Category ${stat.categoryName} (${stat.categoryId}): ${stat.count} products`).join('\n')}

The attached Excel file contains details of all processed products.

This is an automated message from the Icecat Synchronization Service.

Best Regards,
Icecat Bot
            `;
            const info = await this.transporter.sendMail({
                from: `"Icecat Bot" <${process.env.MAIL_USER || 'test@example.com'}>`,
                to: process.env.MAIL_TO || 'test@example.com',
                subject: `Icecat Data Sync Complete - ${today}`,
                text: emailText,
                attachments: [
                    {
                        filename: excelFilename,
                        path: excelPath,
                        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                    }
                ],
            });
            this.logger.log(`Completion email sent: ${info.messageId}`);
            this.logger.log(`Preview URL: ${nodemailer.getTestMessageUrl(info)}`);
            fs.unlinkSync(excelPath);
        } catch (error: any) {
            this.logger.error('Failed to send completion email:', error.message);
            throw error;
        }
    }

    private getCategoryStats(products: any[]) {
        const categoryMap = new Map();
        products.forEach(product => {
            const categoryId = product.CategoryID;
            const categoryName = product.CategoryName || 'Unknown';
            if (!categoryMap.has(categoryId)) {
                categoryMap.set(categoryId, {
                    categoryId,
                    categoryName,
                    count: 0
                });
            }
            categoryMap.get(categoryId).count++;
        });
        return Array.from(categoryMap.values());
    }

    private async fetchAndUnzipXml(url: string): Promise<string> {
        const response = await axios.get(url, {
            responseType: 'arraybuffer',
            auth: { username: this.ICECAT_USERNAME, password: this.ICECAT_PASSWORD },
        });
        const unzipped = zlib.gunzipSync(response.data);
        return unzipped.toString('utf-8');
    }

    private async fetchProductDetails(productId: string, lang = 'en'): Promise<any> {
        const apiUrl = `https://live.icecat.biz/api?shopname=${this.ICECAT_USERNAME}&lang=${lang}&icecat_id=${productId}&app_key=${this.ICECAT_PASSKEY}`;
        try {
            const response = await axios.get(apiUrl, {
                auth: { username: this.ICECAT_USERNAME, password: this.ICECAT_PASSWORD },
            });
            console.log(` Fetched product ${productId} successfully`);
            return response.data;
        } catch (error: any) {
            console.error(` Error fetching product ${productId}:`, error.message);
            return null;
        }
    }

    private async syncData(): Promise<any[]> {
        const processedProducts: any[] = [];
        try {
            const xml = await this.fetchAndUnzipXml(this.DAILY_INDEX_URL);
            const parser = new xml2js.Parser({ explicitArray: false });
            const parsed = await parser.parseStringPromise(xml);
            const files = parsed['ICECAT-interface']?.['files.index']?.file;
            if (!files) {
                console.error('No product entries found.');
                return processedProducts;
            }
            const fileArray = Array.isArray(files) ? files : [files];
            const productsByCategory: Record<string, any[]> = {};
            for (const categoryId of this.TARGET_CATEGORY_IDS) {
                productsByCategory[categoryId] = [];
            }
            for (const entry of fileArray) {
                const categoryId = entry?.$?.Catid;
                if (this.TARGET_CATEGORY_IDS.includes(categoryId)) {
                    productsByCategory[categoryId].push(entry);
                }
            }
            for (const categoryId of this.TARGET_CATEGORY_IDS) {
                const count = productsByCategory[categoryId].length;
                console.log(` Category ${categoryId}: ${count} products found`);
                if (count === 0) {
                    console.log(`No products found for category ${categoryId}`);
                    continue;
                }
            }
            const CATEGORY_MAPPINGS = await this.getCategoryMappings();
            for (const categoryId of this.TARGET_CATEGORY_IDS) {
                const products = productsByCategory[categoryId];
                if (products.length === 0) continue;
                console.log(`\n Processing category ${categoryId} products in batches of 20...`);
                const subcategoryId = CATEGORY_MAPPINGS[categoryId]?.subcategory;
                const subcategoryFound = await this.getSubcategoryWithAttributes(subcategoryId);
                if (!subcategoryFound) {
                    console.error(`Subcategory not found for category ${categoryId}`);
                    continue;
                }
                const BATCH_SIZE = 20;
                const totalBatches = Math.ceil(products.length / BATCH_SIZE);
                for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
                    const start = batchIndex * BATCH_SIZE;
                    const end = Math.min(start + BATCH_SIZE, products.length);
                    const batch = products.slice(start, end);
                    console.log(`\n Processing batch ${batchIndex + 1}/${totalBatches} for category ${categoryId} (${batch.length} products)`);
                    const batchPromises = batch.map(async (product) => {
                        const productId = product?.$?.Product_ID;
                        console.log(` Processing product ID: ${productId}`);
                        try {
                            const productData = await this.fetchProductDetails(productId);
                            if (!productData || !productData?.data) {
                                console.log(` No valid data found for product ${productId}`);
                                return null;
                            }
                            const data = productData.data;
                            const featuresGroups = (data.FeaturesGroups || [])
                                .filter((group: any) => {
                                    const excludedGroups = [
                                        'Sustainability',
                                        'Packaging data',
                                        'Carbon footprint',
                                        'Packaging content',
                                        'Technical details',
                                        'Other features',
                                    ];
                                    const groupName = group?.FeatureGroup?.Name?.Value?.trim();
                                    return groupName && !excludedGroups.includes(groupName);
                                })
                                .map((group: any) => ({
                                    GroupName: group?.FeatureGroup?.Name?.Value,
                                    Features: (group?.Features || []).map((feat: any) => ({
                                        Name: feat?.Feature?.Name?.Value,
                                        Value: feat?.PresentationValue || feat?.Value,
                                    })),
                                }));
                            const productObject = {
                                icecatReferenceNumber: data.GeneralInfo.IcecatId,
                                Title: data.GeneralInfo.Title?.replace(/[\/?=]/g, ' '),
                                modelNumber: data.GeneralInfo.ProductName,
                                brand: data.GeneralInfo.Brand,
                                productName: data.GeneralInfo.Title?.replace(/[\/?=]/g, ' '),
                                regions: this.REGION_ID,
                                model: (data.GeneralInfo.ProductFamily?.Value || data.GeneralInfo.ProductSeries?.Value)
                                    ? (data.GeneralInfo.ProductFamily?.Value || "") + " " + (data.GeneralInfo.ProductSeries?.Value || "")
                                    : "",
                                manufacturerPartNumber: data.GeneralInfo.BrandPartCode,
                                CategoryID: data.GeneralInfo.Category?.CategoryID,
                                CategoryName: data.GeneralInfo.Category?.Name?.Value,
                                ProductFamily: data.GeneralInfo.ProductFamily?.Value,
                                description: data.GeneralInfo.SummaryDescription?.LongSummaryDescription,
                                status: 'pending',
                                addProductFrom: 'UpdatedIcecat',
                            };
                            productObject['category'] = CATEGORY_MAPPINGS[categoryId]?.category;
                            productObject['subcategory'] = CATEGORY_MAPPINGS[categoryId]?.subcategory;
                            const attributes: any[] = [];
                            for (const group of featuresGroups) {
                                for (const feat of group.Features) {
                                    const originalFeatureName = feat?.Name;
                                    const mappedFeatureName = this.mapAttributeName(originalFeatureName);
                                    let featureValue = feat?.Value;
                                    if (originalFeatureName === 'Display diagonal' && typeof featureValue === 'string') {
                                        const match = featureValue.match(/\((\d+\.?\d*)"?\)/);
                                        if (match && match[1]) {
                                            featureValue = match[1];
                                        }
                                    }
                                    const supportedAttribute = subcategoryFound.supportedAttributes.find(
                                        (attr: any) =>
                                            attr.attributeName.toLowerCase() === mappedFeatureName.toLowerCase() ||
                                            (attr.icecatName && attr.icecatName.toLowerCase() === mappedFeatureName.toLowerCase())
                                    );
                                    if (supportedAttribute) {
                                        let shouldInclude = false;
                                        if (productObject.CategoryID === '222') {
                                            shouldInclude = this.ALLOWED_ATTRIBUTES_FOR_CATEGORY_222.includes(mappedFeatureName);
                                        } else if (productObject.CategoryID === '151') {
                                            shouldInclude = this.ALLOWED_ATTRIBUTES_FOR_CATEGORY_151.includes(mappedFeatureName);
                                        } else if (productObject.CategoryID === '897') {
                                            shouldInclude = this.ALLOWED_ATTRIBUTES_FOR_CATEGORY_151.includes(mappedFeatureName);
                                        } else {
                                            shouldInclude = true;
                                        }
                                        if (shouldInclude) {
                                            let filteredUnits = supportedAttribute.supportedUnits;
                                            const specificAttribute = this.SPECIFIC_UNIT_ATTRIBUTES.find(
                                                (item) => item.attributeName === mappedFeatureName
                                            );
                                            if (specificAttribute) {
                                                filteredUnits = filteredUnits.filter(
                                                    (unit: any) => unit.name === specificAttribute.Unit
                                                );
                                            }
                                            const attributeObject = {
                                                attributeName: mappedFeatureName,
                                                unit: filteredUnits[0]
                                                    ? {
                                                        _id: filteredUnits[0]._id.toString(),
                                                        name: filteredUnits[0].name,
                                                    }
                                                    : {},
                                                value: featureValue || '',
                                            };
                                            attributes.push(attributeObject);
                                        }
                                    }
                                }
                            }
                            productObject['attributes'] = attributes;

                            // Add translations for product details
                            const productTranslations = await this.translateProductDetails({
                                title: productObject.productName,
                                // description: productObject.description
                            });
                            productObject['translations'] = productTranslations;

                            console.log(` Successfully processed product ${productId}`);
                            return productObject;
                        } catch (error: any) {
                            console.error(` Error processing product ${productId}:`, error.message);
                            return null;
                        }
                    });
                    const batchResults = await Promise.all(batchPromises);
                    const validProducts = batchResults.filter(product => product !== null);
                    if (validProducts.length > 0) {
                        try {
                            console.log(` Saving batch ${batchIndex + 1} with ${validProducts.length} products to database...`);

                            // Enhanced duplicate check with multiple fields
                            const icecatReferenceNumbers = validProducts.map(p => p.icecatReferenceNumber).filter(Boolean);
                            const modelNumbers = validProducts.map(p => p.modelNumber).filter(Boolean);
                            const manufacturerPartNumbers = validProducts.map(p => p.manufacturerPartNumber).filter(Boolean);

                            // Check for existing products based on multiple criteria
                            const existingProducts = await this.icecatModel.find({
                                $or: [
                                    { icecatReferenceNumber: { $in: icecatReferenceNumbers } },
                                    { modelNumber: { $in: modelNumbers } },
                                    { manufacturerPartNumber: { $in: manufacturerPartNumbers } }
                                ]
                            }).select('icecatReferenceNumber modelNumber manufacturerPartNumber');

                            // Create sets for efficient lookup
                            const existingIcecatRefs = new Set(existingProducts.map(p => p.icecatReferenceNumber).filter(Boolean));
                            // const existingModelNumbers = new Set(existingProducts.map(p => p.modelNumber).filter(Boolean));
                            // const existingManufacturerParts = new Set(existingProducts.map(p => p.manufacturerPartNumber).filter(Boolean));

                            const productsToUpdate = [];
                            const productsToCreate = [];

                            for (const productObject of validProducts) {
                                // Check if product already exists based on any of the three criteria
                                const existsByIcecatRef = productObject.icecatReferenceNumber && existingIcecatRefs.has(productObject.icecatReferenceNumber);
                                // const existsByModelNumber = productObject.modelNumber && existingModelNumbers.has(productObject.modelNumber);
                                // const existsByManufacturerPart = productObject.manufacturerPartNumber && existingManufacturerParts.has(productObject.manufacturerPartNumber);

                                if (existsByIcecatRef) {
                                    // Product already exists, skip creation
                                    let matchedField = '';
                                    if (existsByIcecatRef) matchedField = 'icecatReferenceNumber';
                                    // else if (existsByModelNumber) matchedField = 'modelNumber';
                                    // else if (existsByManufacturerPart) matchedField = 'manufacturerPartNumber';

                                    console.log(` Product ${productObject.icecatReferenceNumber} already exists (matched by ${matchedField}), skipping creation...`);

                                    // Optional: If you want to update existing products instead of skipping
                                    // Find the existing product to update
                                    const existingProduct = existingProducts.find(p =>
                                        (existsByIcecatRef && p.icecatReferenceNumber === productObject.icecatReferenceNumber)
                                        // (existsByModelNumber && p.modelNumber === productObject.modelNumber) ||
                                        // (existsByManufacturerPart && p.manufacturerPartNumber === productObject.manufacturerPartNumber)
                                    );

                                    if (existingProduct) {
                                        productsToUpdate.push({
                                            updateOne: {
                                                filter: { icecatReferenceNumber: existingProduct.icecatReferenceNumber },
                                                update: {
                                                    $set: {
                                                        ...productObject,
                                                        updatedAt: new Date()
                                                    }
                                                }
                                            }
                                        });
                                        processedProducts.push({
                                            ...productObject,
                                            operation: 'updated',
                                            updatedAt: new Date()
                                        });
                                    }
                                    continue;
                                }

                                // Product doesn't exist, add it to create list
                                productsToCreate.push({
                                    ...productObject,
                                    createdAt: new Date(),
                                    updatedAt: new Date()
                                });
                                processedProducts.push({
                                    ...productObject,
                                    operation: 'created',
                                    createdAt: new Date(),
                                    updatedAt: new Date()
                                });
                            }

                            // Handle updates
                            if (productsToUpdate.length > 0) {
                                await this.icecatModel.bulkWrite(productsToUpdate);
                                console.log(` Updated ${productsToUpdate.length} existing products`);
                            }

                            // Handle creates
                            if (productsToCreate.length > 0) {
                                await this.icecatModel.insertMany(productsToCreate);
                                console.log(` Created ${productsToCreate.length} new products`);
                            }

                            console.log(` Successfully processed batch ${batchIndex + 1}: ${productsToUpdate.length} updated, ${productsToCreate.length} created, ${validProducts.length - productsToUpdate.length - productsToCreate.length} skipped`);

                        } catch (error: any) {
                            console.error(` Error saving batch ${batchIndex + 1} to database:`, error.message);
                        }
                    } else {
                        console.log(` No valid products in batch ${batchIndex + 1} to save`);
                    }
                    console.log(` Completed processing batch ${batchIndex + 1}/${totalBatches} for category ${categoryId}`);
                }
                console.log(`\n Completed processing all batches for category ${categoryId}`);
            }
            console.log("\n All data processing completed successfully!");
            return processedProducts;
        } catch (error: any) {
            console.error(' Fatal error in syncData:', error.message);
            console.error(error);
            return processedProducts;
        }
    }
      
    // added translation function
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



    @Cron('47 14 * * *', {
        name: 'syncDataEveryDay',
        timeZone: process.env.ICECAT_TIMEZONE || 'Asia/Kolkata',
    })
    async syncDataEveryDay() {
        this.logger.log('Icecat job starting');
        try {
            const processedProducts = await this.syncData();
            if (processedProducts.length > 0) {
                await this.sendIcecatCompletionEmail(processedProducts);
                this.logger.log(`Completion email sent with ${processedProducts.length} products`);
            } else {
                this.logger.warn('No products were processed, skipping email notification');
            }
            this.logger.log(' Icecat job completed successfully');
        } catch (err: any) {
            this.logger.error(` Icecat job failed: ${err.message}`, err.stack);
        }
    }



    async getIcecatProducts(
        page: number,
        limit: number,
        date: string,
        search: string,
        sortBy: string,
        brand: string[]
    ): Promise<any> {
        const skip = (page - 1) * limit;
        const filter: any = { deletedAt: null };
        const sortOptions: any = { icecatReferenceNumber: 1 };
        let limitVal = Number(limit) || 10;

        let startOfDay: Date | undefined;
        let endOfDay: Date | undefined;
        if (date) {

            startOfDay = new Date(date);
            endOfDay = new Date(date);
            endOfDay.setDate(endOfDay.getDate() + 1);

            filter.createdAt = {
                $gte: startOfDay,
                $lt: endOfDay
            };
        }
        if (sortBy) {
            sortOptions[sortBy] = sortBy === 'asc' ? -1 : 1;
        }
        if (brand && brand.length > 0) {
            filter['brand'] = { $in: brand };
        }

        const aggregationPipeline: any[] = [];
        if (search) {
            aggregationPipeline.push({
                $search: {
                    index: "default",
                    text: {
                        query: search,
                        path: ["icecatReferenceNumber"],
                    },
                }
            });
        }

        // Products aggregation
        aggregationPipeline.push(
            { $match: filter },
            // Add lookup to join with subcategories collection
            {
                $lookup: {
                    from: "subcategories",
                    localField: "subcategory",
                    foreignField: "_id",
                    as: "subcategoryData"
                }
            },

            {
                $unwind: {
                    path: "$subcategoryData",
                    preserveNullAndEmptyArrays: true // This will keep products even if they don't have subcategory
                }
            },
            {
                $project: {
                    _id: 1,
                    model: 1,
                    modelNumber: 1,
                    attributes: 1,
                    productImages: 1,
                    productName: 1,
                    icecatReferenceNumber: 1,
                    brand: 1,
                    status: 1,
                    createdAt: 1,
                    updatedAt: 1,
                    subcategory: 1,
                    subcategoryName: "$subcategoryData.subcategoryName",
                },
            },
            { $sort: sortOptions },
            { $skip: skip },
            { $limit: limitVal },
        );

        const productsPromise = this.icecatModel.aggregate(aggregationPipeline).exec();
        const countPromise = this.icecatModel.countDocuments(filter);

        // Unique createdAt dates aggregation
        const uniqueDatesPromise = this.icecatModel.aggregate([
            { $match: filter },
            {
                $project: {
                    dateOnly: {
                        $dateToString: { format: "%Y-%m-%d", date: "$createdAt" }
                    }
                }
            },
            {
                $group: {
                    _id: "$dateOnly"
                }
            },
            { $sort: { _id: -1 } }
        ]).exec();

        const [products, totalCount, uniqueDatesAgg] = await Promise.all([
            productsPromise,
            countPromise,
            uniqueDatesPromise
        ]);

        const data = products.map((product: any) => {
            const formattedCreatedAt = formatDate(product.createdAt);
            const formattedUpdatedAt = formatDate(product.updatedAt);

            return {
                ...product,
                createdAt: formattedCreatedAt,
                updatedAt: formattedUpdatedAt,
            };
        });

        const uniqueDates = uniqueDatesAgg.map(d => d._id);
        // console.log(data , "data")

        return { data, totalCount, uniqueCreatedDates: uniqueDates };
    }

    async getProductByRefrenceNumber(icecatReferenceNumber: string): Promise<any> {
        const product: any = await this.productModel
            .findOne({ icecatReferenceNumber: icecatReferenceNumber })
            .populate('regions')
            .populate({
                path: 'category',
                populate: {
                    path: 'subcategory',
                    model: 'subcategory',
                    populate: {
                        path: 'supportedAttributes',
                        model: 'Attribute',

                    },
                },
            })
            .populate({
                path: 'subcategory',
                populate: {
                    path: 'supportedAttributes',
                    model: 'Attribute',

                },
            });



        if (!product || (product && product.deletedAt !== null)) {
            throw new HttpException({
                message: 'Product with this reference number does not exist or has been deleted',
                statusCode: HttpStatus.NOT_FOUND
            }, HttpStatus.NOT_FOUND);
        }
        //   console.log(product, "product from api")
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



    async getProductById(id: string): Promise<any> {
        const product: any = await this.icecatModel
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

                    },
                },
            })
            .populate({
                path: 'subcategory',
                populate: {
                    path: 'supportedAttributes',
                    model: 'Attribute',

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


    async updateProductFromIcecat(id: string): Promise<any> {
        try {
            // First, get the icecat product data
            const icecatProduct: any = await this.icecatModel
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
                        },
                    },
                })
                .populate({
                    path: 'subcategory',
                    populate: {
                        path: 'supportedAttributes',
                        model: 'Attribute',
                    },
                });

            if (!icecatProduct || (icecatProduct && icecatProduct.deletedAt !== null)) {
                throw new HttpException('Icecat product not found', HttpStatus.NOT_FOUND);
            }

            // Extract icecatReferenceNumber
            const icecatReferenceNumber = icecatProduct.icecatReferenceNumber;

            if (!icecatReferenceNumber) {
                throw new HttpException('icecatReferenceNumber not found in icecat product', HttpStatus.BAD_REQUEST);
            }

            // Find the main product using icecatReferenceNumber
            let mainProduct = await this.productModel.findOne({
                icecatReferenceNumber: icecatReferenceNumber,
                deletedAt: null
            });

            // If product doesn't exist, create new product from icecat data
            if (!mainProduct) {
                const newProductData = {
                    ...icecatProduct.toObject(),
                    _id: undefined, // Remove icecat _id
                    status: 'active', // Set status to active when creating from icecat
                    createdAt: new Date(),
                    updatedAt: new Date()
                };

                mainProduct = await this.productModel.create(newProductData);

                return {
                    success: true,
                    message: 'Successfully created new product from icecat data',
                    productId: mainProduct._id,
                    icecatReferenceNumber: icecatReferenceNumber,
                    status: 'active',
                    action: 'created'
                };
            }

            // Prepare attributes for update
            let hasUpdates = false;
            const updatedAttributes = [];

            // If mainProduct has existing attributes, start with them
            if (mainProduct.attributes && Array.isArray(mainProduct.attributes)) {
                updatedAttributes.push(...mainProduct.attributes);
            }

            // Update attributes from icecat data
            if (icecatProduct.attributes && Array.isArray(icecatProduct.attributes)) {
                icecatProduct.attributes.forEach(icecatAttr => {
                    const { attributeName, value: newValue, unit } = icecatAttr;

                    //  Log incoming attribute details
                    // console.log(`[Icecat Attribute] ${attributeName}`);
                    // console.log(`  ├─ Value: ${newValue}`);
                    // console.log(`  └─ Unit: ${unit ? JSON.stringify(unit) : 'No Unit Found'}`);

                    // Find existing attribute in main product
                    const existingAttrIndex = updatedAttributes.findIndex(
                        attr => attr.attributeName === attributeName
                    );

                    if (existingAttrIndex !== -1) {
                        // Attribute exists, check if value or unit is different
                        const currentValue = updatedAttributes[existingAttrIndex].value;
                        const currentUnit = updatedAttributes[existingAttrIndex].unit;

                        if (
                            currentValue !== newValue ||
                            JSON.stringify(currentUnit) !== JSON.stringify(unit)
                        ) {
                            // Update value and unit
                            updatedAttributes[existingAttrIndex].value = newValue;
                            updatedAttributes[existingAttrIndex].unit = unit || null;
                            hasUpdates = true;
                        }
                    } else {
                        // New attribute, add with unit
                        updatedAttributes.push({
                            attributeName: attributeName,
                            value: newValue,
                            unit: unit || null,
                        });
                        hasUpdates = true;
                    }
                });
            }


            // Update the product only if there are changes
            if (hasUpdates) {
                await this.productModel.findByIdAndUpdate(
                    mainProduct._id,
                    {
                        attributes: updatedAttributes,
                        status: 'active', // Set status to active when updating from icecat
                        updatedAt: new Date()
                    },
                    { new: true }
                );

                return {
                    success: true,
                    message: 'Successfully updated product data',
                    productId: mainProduct._id,
                    icecatReferenceNumber: icecatReferenceNumber,
                    updatedAttributesCount: updatedAttributes.length,
                    status: 'active',
                    action: 'updated'
                };
            } else {
                return {
                    success: true,
                    message: 'No updates needed - all attributes are already up to date',
                    productId: mainProduct._id,
                    icecatReferenceNumber: icecatReferenceNumber,
                    action: 'no_update'
                };
            }

        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }

            throw new HttpException(
                'Error updating product from icecat data: ' + error.message,
                HttpStatus.INTERNAL_SERVER_ERROR
            );
        }
    }



    async deleteIcecatData(id: string): Promise<{ success: boolean; message: string; deletedId: string }> {
        const deletedData = await this.icecatModel.findByIdAndDelete(id);

        if (!deletedData) {
            throw new HttpException('Data not found', HttpStatus.NOT_FOUND);
        }

        return {
            success: true,
            message: 'Data deleted successfully',
            deletedId: id
        };
    }


    async refuseAll(ids: string[]): Promise<{ success: boolean; message: string; deletedIds: string[] }> {
        const deletedIds: string[] = [];

        for (const id of ids) {
            const icateId = new mongoose.Types.ObjectId(id);
            console.log(icateId);
            const data = await this.icecatModel.findById(icateId);
            if (data) {
                await this.icecatModel.findByIdAndDelete(icateId);
                deletedIds.push(id);
            }
        }

        if (deletedIds.length === 0) {
            throw new HttpException('No matching data found for deletion', HttpStatus.NOT_FOUND);
        }

        return {
            success: true,
            message: 'Data deleted successfully',
            deletedIds
        };
    }

    async approveAll(ids: string[]): Promise<{ success: boolean; message: string; deletedIds: string[] }> {
        const deletedIds: string[] = [];

        for (const id of ids) {
            const icateId = new mongoose.Types.ObjectId(id);
            // console.log(icateId);
            const data = await this.icecatModel.findById(icateId);
            if (data) {
                await this.icecatModel.findByIdAndDelete(icateId);
                deletedIds.push(id);
            }
        }

        if (deletedIds.length === 0) {
            throw new HttpException('No matching data found for deletion', HttpStatus.NOT_FOUND);
        }

        return {
            success: true,
            message: 'Data deleted successfully',
            deletedIds
        };
    }

    async updateProductsFromIcecat(ids: string[]): Promise<any> {
        const results = [];
        console.log(ids);
        for (const id of ids) {
            try {
                const result = await this._updateSingleProductFromIcecat(id);
                results.push({ id, ...result });
            } catch (error) {
                results.push({
                    id,
                    success: false,
                    message: `Error processing ID ${id}: ${error.message}`,
                    action: 'error',
                });
            }
        }

        return {
            success: true,
            message: 'Batch update process completed',
            processedCount: results.length,
            results,
        };
    }

    private async _updateSingleProductFromIcecat(id: string): Promise<any> {
        // Get the icecat product data
        const icecatProduct: any = await this.icecatModel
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
                    },
                },
            })
            .populate({
                path: 'subcategory',
                populate: {
                    path: 'supportedAttributes',
                    model: 'Attribute',
                },
            });

        if (!icecatProduct || icecatProduct.deletedAt !== null) {
            return {
                success: false,
                message: `Icecat product not found for id: ${id}`,
                action: 'not_found',
            };
        }

        const icecatReferenceNumber = icecatProduct.icecatReferenceNumber;

        if (!icecatReferenceNumber) {
            return {
                success: false,
                message: `icecatReferenceNumber missing for icecat product id: ${id}`,
                action: 'missing_reference',
            };
        }

        // Find main product
        let mainProduct = await this.productModel.findOne({
            icecatReferenceNumber,
            deletedAt: null,
        });

        if (!mainProduct) {
            // Create new product
            const newProductData = {
                ...icecatProduct.toObject(),
                _id: undefined,
                status: 'active',
                createdAt: new Date(),
                updatedAt: new Date(),
            };

            mainProduct = await this.productModel.create(newProductData);

            return {
                success: true,
                message: `Created new product for icecatReferenceNumber: ${icecatReferenceNumber}`,
                productId: mainProduct._id,
                icecatReferenceNumber,
                status: 'active',
                action: 'created',
            };
        }

        // Prepare attributes
        let hasUpdates = false;
        const updatedAttributes = [];

        if (mainProduct.attributes && Array.isArray(mainProduct.attributes)) {
            updatedAttributes.push(...mainProduct.attributes);
        }

        if (icecatProduct.attributes && Array.isArray(icecatProduct.attributes)) {
            for (const icecatAttr of icecatProduct.attributes) {
                const { attributeName, value: newValue, unit } = icecatAttr;



                const existingIndex = updatedAttributes.findIndex(
                    attr => attr.attributeName === attributeName
                );

                if (existingIndex !== -1) {
                    const currentValue = updatedAttributes[existingIndex].value;
                    const currentUnit = updatedAttributes[existingIndex].unit;

                    if (currentValue !== newValue || JSON.stringify(currentUnit) !== JSON.stringify(unit)) {
                        updatedAttributes[existingIndex].value = newValue;
                        updatedAttributes[existingIndex].unit = unit;
                        hasUpdates = true;
                    }
                } else {
                    updatedAttributes.push({
                        attributeName,
                        value: newValue,
                        unit: unit || null,
                    });
                    hasUpdates = true;
                }
            }
        }

        if (hasUpdates) {
            await this.productModel.findByIdAndUpdate(
                mainProduct._id,
                {
                    attributes: updatedAttributes,
                    status: 'active',
                    updatedAt: new Date(),
                },
                { new: true }
            );

            return {
                success: true,
                message: `Updated product for icecatReferenceNumber: ${icecatReferenceNumber}`,
                productId: mainProduct._id,
                icecatReferenceNumber,
                updatedAttributesCount: updatedAttributes.length,
                status: 'active',
                action: 'updated',
            };
        } else {
            return {
                success: true,
                message: `No update needed for icecatReferenceNumber: ${icecatReferenceNumber}`,
                productId: mainProduct._id,
                icecatReferenceNumber,
                action: 'no_update',
            };
        }
    }

}


import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Accessory, AccessoryDocument } from './accessory.schema';
import mongoose, { Model } from 'mongoose';
import { formatDate } from 'src/services/common.services';
import { ProductsService } from 'src/products/products.service';
import {
  subcategory,
  subcategoryDocument,
} from 'src/subcategories/subcategories.schema';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const XLSX = require('xlsx');
import { Language, LanguageDocument } from 'src/language/language.schema';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { Translate } = require('@google-cloud/translate').v2;
import { Translate as TranslateType } from '@google-cloud/translate/build/src/v2';
import { Region, RegionDocument } from 'src/regions/regions.schema';
import OpenAI from 'openai';
import { BlobServiceClient, BlockBlobClient } from '@azure/storage-blob';
import * as fs from 'fs';
import * as path from 'path';
import { Retailer, RetailerDocument } from 'src/retailers/retailers.schema';
import { RetailerData, RetailerDataDocument } from 'src/retailers/retailerData.schema';

@Injectable()
export class AccessoryService {
  private translate: typeof TranslateType;
  private readonly openai: OpenAI;
  azureConnection = process.env.CONNECTION_STRING;
  containerName = process.env.CONTAINER_NAME;
  constructor(
    @InjectModel(Accessory.name)
    private accessoryModel: Model<AccessoryDocument>,
    private readonly productsService: ProductsService,
    @InjectModel(subcategory.name)
    private subcategoryModel: Model<subcategoryDocument>,
    @InjectModel(Language.name)
    private languageModel: Model<LanguageDocument>,
    @InjectModel(Region.name) private regionModel: Model<RegionDocument>,
  ) {
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY, // defaults to process.env["OPENAI_API_KEY"]
    });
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

  async getDefaultRegionId() {
    try {
      const regionId = await this.regionModel.findOne({ isDefault: true });
      return regionId._id.toString();
    } catch (error) {
      console.log(error);
    }
  }

  async create(createAccessoryDto: any): Promise<any> {
    try {
      const translate = new Translate({
        key: process.env.GOOGLE_TRANSLATION_KEY,
      });

      const { accessoryName, regions , regionName } = createAccessoryDto;

      // Check if a duplicate combination of accessory name and region exists
      const existingAccessory = await this.accessoryModel.findOne({
        accessoryName,
        regions: { $all: regions },
        deletedAt: null,
      });

      if (existingAccessory) {
        throw new HttpException(
          'An accessory with the same name and region already exists.',
          HttpStatus.OK,
        );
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
            const [accessoryNameTranslation, detailsTranslation] =
              await Promise.all([
                translate.translate(accessoryName, languageCode),
                translate.translate(
                  createAccessoryDto.description,
                  languageCode,
                ),
              ]);
            translations.push({
              languageName: languageName,
              value: [
                {
                  accessoryName: accessoryNameTranslation[0],
                },
                {
                  description: detailsTranslation[0],
                },
              ],
              languageId: _id,
            });
          } catch (error) {
            console.error(`Translation failed for ${languageCode}:`, error);
            translations.push({
              languageName: languageName,
              value: [
                {
                  accessoryName: accessoryName,
                },
                {
                  description: createAccessoryDto.description,
                },
              ],
              languageId: _id,
            });
          }
        }),
      );
      createAccessoryDto.translations = translations;

      const accessory = new this.accessoryModel(createAccessoryDto);
      const accessoryresponse = await accessory.save()
      const accessoryWithRegionName = {
        ...accessoryresponse.toObject(),
        regionName: regionName,
      };
      return accessoryWithRegionName;
      
    } catch (error) {
      throw error;
    }
  }

  async getAccessories(
  page: number,
  limit: number,
  sort: string,
  search: string,
  sortBy: string,
  status: string,
  category: string[],
  subcategory: string[],
  region: string[],
  productId: string,
  regionId: string,
  retailerId: string,
  pageSize: any,
  brand: string[]
): Promise<any> {
  const skip = (page - 1) * limit;
  let filteredAccessories;
  let accessoriesPromise;
  let totalCountPromise;
  const filter = {
    deletedAt: null,
  };

  const sortOptions: any = { accessoryName: 1 };

  if (sort) {
    sortOptions[sort] = sortBy === 'asc' ? -1 : 1;
  }

  if (search) {
    filter['$or'] = [
      { modelNumber: { $regex: search, $options: 'i' } },
      { accessoryName: { $regex: search, $options: 'i' } },
    ];
  }

  if (status) {
    filter['status'] = { $eq: status };
  }

  // Apply subcategory filter
  if (subcategory && subcategory.length > 0) {
    filter['subcategory'] = { $in: subcategory };
  }

  // Apply category filter
  if (category && category.length > 0) {
    filter['category'] = { $in: category };
  }

  if (region && region.length > 0) {
    filter['regions'] = { $in: region };
  }

  if (brand && brand.length > 0) {
    filter['brand'] = { $in: brand };
  }

  
  if (productId) {
    const compatibilityData = await this.productsService.getMapping(
      productId,
      regionId,
      retailerId,
      page,
      pageSize,
      subcategory,
    );

    const accessoriesQueryWithProductFilter = await this.accessoryModel
      .find(filter)
      .select(' -translations -retailers')
      .sort(sortOptions)
      .populate('regions', '_id regionName')
      .populate('category', '_id categoryName')
      .populate('subcategory', '_id subcategoryName')
      .skip(skip)
      .limit(limit);

    const compatibilityAccessories: any =
      compatibilityData[0].matchedAccessories;
    const allAccessories: any = accessoriesQueryWithProductFilter;
    filteredAccessories = compatibilityAccessories.filter(
      (compatibility: any) =>
        allAccessories.some((accessory: any) =>
          accessory._id.equals(compatibility._id),
        ),
    );
    filteredAccessories = await this.accessoryModel.populate(
      filteredAccessories,
      {
        path: 'regions',
        select: '_id regionName'
      },
    );

    filteredAccessories = await this.accessoryModel.populate(
      filteredAccessories,
      {
        path: 'subcategory',
        select: '_id subcategoryName'
      },
    );

    filteredAccessories = await this.accessoryModel.populate(
      filteredAccessories,
      {
        path: 'category',
        select: '_id categoryName'
      },
    );
  }

  const accessoriesQuery = this.accessoryModel
    .find(filter)
    .select(' -translations -retailers')
    .sort(sortOptions)
    .populate('regions', '_id regionName')
    .populate('category', '_id categoryName')
    .populate('subcategory', '_id subcategoryName')
    .skip(skip)
    .limit(limit);

  if (productId) {
    accessoriesPromise = filteredAccessories;
    totalCountPromise = filteredAccessories.length;
  } else {
    accessoriesPromise = accessoriesQuery.exec();
    totalCountPromise = this.accessoryModel.countDocuments(filter).exec();
  }

  const [accessories, totalCount] = await Promise.all([
    accessoriesPromise,
    totalCountPromise,
  ]);

  const data = accessories.map((accessory: any) => {
    const formattedCreatedAt = formatDate(accessory.createdAt);
    const formattedUpdatedAt = formatDate(accessory.updatedAt);
    const accessoryImagesURL = accessory.accessoryImages;

    const attributesWithoutTranslations = accessory.attributes?.map((attr: any) => {
      const { translations, ...attrWithoutTranslations } = attr.toObject ? attr.toObject() : attr;
      return attrWithoutTranslations;
    });

    const filteredStoreMappedProduct = accessory.storeMappedProduct?.map((product: any) => ({
      images: product.images || []
    }));

    if (productId) {
      return {
        ...accessory,
        attributes: attributesWithoutTranslations,
        storeMappedProduct: filteredStoreMappedProduct,
        accessoryImagesURL: accessoryImagesURL,
        createdAt: formattedCreatedAt,
        updatedAt: formattedUpdatedAt,
      };
    } else {
      return {
        ...accessory.toObject(),
        attributes: attributesWithoutTranslations,
        storeMappedProduct: filteredStoreMappedProduct,
        accessoryImagesURL: accessoryImagesURL,
        createdAt: formattedCreatedAt,
        updatedAt: formattedUpdatedAt,
      };
    }
  });

  return { data, totalCount };
}

  async deleteAccessory(id: string): Promise<any> {
    const accessory: any = await this.accessoryModel.findById(id);

    if (!accessory) {
      throw new HttpException('accessory not found', HttpStatus.OK);
    }

    if (accessory.deletedAt !== null) {
      throw new HttpException('accessory already deleted', HttpStatus.OK);
    }

    const deletedAt = new Date();
    await this.accessoryModel.findByIdAndUpdate(id, { deletedAt });
    return;
  }

  async getAccessoryById(id: string): Promise<any> {
    const accessory: any = await this.accessoryModel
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
    if (!accessory || (accessory && accessory.deletedAt !== null)) {
      throw new HttpException('accessory not found', HttpStatus.OK);
    }

    // Generate the image URLs for each accessory
    const accessoryImagesURL = accessory.accessoryImages;

    // Create a modified result object with the image URLs
    const result = {
      ...accessory.toObject(),
      accessoryImagesURL: accessoryImagesURL,
      // attributes: transformedAttributes,
    };

    return result;
  }

  async updateAccessoryById(
    id: string,
    updateAccessoryDto: any,
  ): Promise<AccessoryDocument> {
    const translate = new Translate({
      key: process.env.GOOGLE_TRANSLATION_KEY,
    });
    const accessory: any = await this.accessoryModel.findById(id).exec();

    if (!accessory || (accessory && accessory.deletedAt !== null)) {
      throw new HttpException('Accessory not found', HttpStatus.OK);
    }
    if (updateAccessoryDto.accessoryName || updateAccessoryDto.description) {
      const translations = [];

      const allLanguages = await this.languageModel
        .find({ deletedAt: null, isSelected: true })
        .select('languageCode languageName _id')
        .lean();

      // Add all languages from array1 to the translations array
      await Promise.all(
        allLanguages.map(async ({ languageName, languageCode, _id }) => {
          try {
            const [accessoryNameTranslation, detailsTranslation] =
              await Promise.all([
                translate.translate(
                  updateAccessoryDto.accessoryName,
                  languageCode,
                ),
                translate.translate(
                  updateAccessoryDto.description,
                  languageCode,
                ),
              ]);
            translations.push({
              languageName: languageName,
              value: [
                {
                  accessoryName: accessoryNameTranslation[0],
                },
                {
                  description: detailsTranslation[0],
                },
              ],
              languageId: _id,
            });
          } catch (error) {
            console.error(`Translation failed for ${languageCode}:`, error);
            translations.push({
              languageName: languageName,
              value: [
                {
                  accessoryName: updateAccessoryDto.accessoryName,
                },
                {
                  description: updateAccessoryDto.description,
                },
              ],
              languageId: _id,
            });
          }
        }),
      );
      updateAccessoryDto.translations = translations;
    }

    Object.assign(accessory, updateAccessoryDto);

    await accessory.save();
    accessory.accessoryImagesURL = accessory.accessoryImages;
    return accessory;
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

  async accessoryImageUpload(id: string, accessoryImage: any) {
    const uploadPromises: Promise<string>[] = [];

    for (const myfile of accessoryImage) {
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
      await this.accessoryModel.findByIdAndUpdate(
        id,
        {
          $push: { accessoryImages: uploadedUrls },
        },
        { new: true },
      );
    }

    return {
      accessoryImages: uploadedUrls,
      accessoryImagesURL: uploadedUrls,
    };
  }

  getBlobNameFromUrl(blobUrl: string) {
    const urlParts = blobUrl.split('/')[4];
    return urlParts;
  }

  async deleteImages(id: string, imageId: string) {
    const blobName = this.getBlobNameFromUrl(imageId);
    const blockBlobClient = this.getBlobClient(blobName);
    let accessoriesData: any;
    try {
      await blockBlobClient.delete();
      accessoriesData = await this.accessoryModel
        .findByIdAndUpdate(
          id,
          {
            $pull: { accessoryImages: imageId },
          },
          { new: true },
        )
        .select('accessoryImages')
        .lean();
    } catch (error) {
      console.error(`Error deleting blob "${blobName}": ${error.message}`);
      throw error;
    }

    return {
      accessoryImages: accessoriesData.accessoryImages,
      accessoryImagesURL: accessoriesData.accessoryImages,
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

  async findMatchedAccessory(category: string, subcategory: string) {
    const matchedAccessory = await this.accessoryModel.find({
      category,
      subcategory,
      deletedAt: null,
    });
    return matchedAccessory;
  }


// added compatibility notes on import export file bulk upload

  async documentSaveAccesory(file: any, req: any) {
  try {
    const workbook = XLSX.readFile(file.path);
    const sheetName = workbook.SheetNames[0];
    const worksheetData = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
    const exampleObject = req.body;

    // ==================== Helper Functions ====================
    function fetchValueByHeader(row, header) {
      return row[header] || null;
    }

    function createObjectsWithDynamicValues(exampleObject, data) {
      const objectsWithDynamicValues = [];
      for (const row of data) {
        const newRowObject: any = {};
        for (const key in exampleObject) {
          const header = exampleObject[key];
          if (key === 'regions' || key === 'category' || key === 'subcategory') {
            newRowObject[key] = exampleObject[key];
          } else if (key === 'compatibilityNotes') {
            
            let rawValue = null;
            
            // If header is undefined or not provided, try common column names
            if (!header || header === undefined) {
              const defaultHeaders = ['CompatibilityNotes', 'CompatiblityNotes', 'Compatiblity Notes', 'Compatibility Notes'];
              for (const defaultHeader of defaultHeaders) {
                rawValue = fetchValueByHeader(row, defaultHeader);
                if (rawValue) {
                  break;
                }
              }
            } else {
              rawValue = fetchValueByHeader(row, header);
              
              // Fallback: Try common misspellings if not found
              if (!rawValue) {
                const alternativeHeaders = ['CompatiblityNotes', 'Compatiblity Notes', 'CompatibilityNotes', 'Compatibility Notes'];
                for (const altHeader of alternativeHeaders) {
                  rawValue = fetchValueByHeader(row, altHeader);
                  if (rawValue) {
                    break;
                  }
                }
              }
            }
            if (rawValue && typeof rawValue === 'string' && rawValue.trim() !== '') {
              // Split by comma and create array of objects
              const notesArray = rawValue.split(',').map(note => {
                const trimmedNote = note.trim();
                return trimmedNote ? { name: trimmedNote } : null;
              }).filter(note => note !== null);
              
              
              if (notesArray.length > 0) {
                newRowObject[key] = notesArray;
              } else {
                newRowObject[key] = [];
              }
            } else {
              newRowObject[key] = [];
            }
          } else if (key === 'attributes') {
            if (!Array.isArray(exampleObject.attributes)) {
              exampleObject.attributes = [exampleObject.attributes];
            }
            const newAttributes = [];
            for (const attribute of exampleObject.attributes) {
              const temp = JSON.parse(attribute);
              const value = fetchValueByHeader(row, temp.value);
              if (value !== null && value !== undefined && value !== '') {
                newAttributes.push({ ...temp, value });
              }
            }
            if (newAttributes.length > 0) {
              newRowObject.attributes = newAttributes;
            }
          } else {
            const value = fetchValueByHeader(row, header);
            newRowObject[key] = value !== null && value !== undefined && value !== '' ? value : 'No data in sheet';
          }
        }
        objectsWithDynamicValues.push(newRowObject);
      }
      return objectsWithDynamicValues;
    }

    function normalizeString(str) {
      return str ? str.trim().replace(/[.,;!?]+$/, '').toLowerCase() : '';
    }

    function buildNormalizedNotesMap(notes) {
      const map = new Map();
      if (!notes || !Array.isArray(notes)) return map;
      
      for (const note of notes) {
        if (note.name) {
          const normalized = normalizeString(note.name);
          map.set(normalized, note);
        }
      }
      return map;
    }

    function generateUniqueIds(count) {
      const baseTimestamp = Date.now();
      const ids = [];
      for (let i = 0; i < count; i++) {
        const random = Math.floor(Math.random() * 10000);
        ids.push((baseTimestamp + i + random).toString());
      }
      return ids;
    }

    function mergeCompatibilityNotes(existingNotes, newNotes) {
      if (!newNotes || newNotes.length === 0) {
        return existingNotes || [];
      }

      const existingNotesMap = buildNormalizedNotesMap(existingNotes);
      const preGeneratedIds = generateUniqueIds(newNotes.length);
      let idIndex = 0;
      
      const mergedNotes = [];
      
      for (const newNote of newNotes) {
        const normalizedNewName = normalizeString(newNote.name);
        const existingNote = existingNotesMap.get(normalizedNewName);
        
        if (existingNote) {
          mergedNotes.push({ name: newNote.name, id: existingNote.id });
        } else {
          mergedNotes.push({ name: newNote.name, id: preGeneratedIds[idIndex++] });
        }
      }
      
      return mergedNotes;
    }

    function areObjectsEqual(obj1, obj2) {
      const normalizedObj1 = { ...obj1 };
      const normalizedObj2 = { ...obj2 };

      // FIX: Don't normalize if one is empty and other is not
      const obj1HasNotes = normalizedObj1.compatibilityNotes && normalizedObj1.compatibilityNotes.length > 0;
      const obj2HasNotes = normalizedObj2.compatibilityNotes && normalizedObj2.compatibilityNotes.length > 0;


      // If one has notes and other doesn't, they're different
      if (obj1HasNotes !== obj2HasNotes) {
     
        return false;
      }

      // If both are empty, normalize to empty arrays
      if (!obj1HasNotes && !obj2HasNotes) {
        normalizedObj1.compatibilityNotes = [];
        normalizedObj2.compatibilityNotes = [];
      }

      // Normalize compatibilityNotes properly
      if (obj1HasNotes) {
        const notesMap = buildNormalizedNotesMap(normalizedObj1.compatibilityNotes);
        normalizedObj1.compatibilityNotes = Array.from(notesMap.values())
          .map(note => ({
            name: normalizeString(note.name),
            id: note.id || undefined
          }))
          .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      } else {
        normalizedObj1.compatibilityNotes = [];
      }

      if (obj2HasNotes) {
        const notesMap = buildNormalizedNotesMap(normalizedObj2.compatibilityNotes);
        normalizedObj2.compatibilityNotes = Array.from(notesMap.values())
          .map(note => ({
            name: normalizeString(note.name),
            id: note.id || undefined
          }))
          .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      } else {
        normalizedObj2.compatibilityNotes = [];
      }

      const isEqual = JSON.stringify(normalizedObj1) === JSON.stringify(normalizedObj2);
      
     
      return isEqual;
    }

    function getInventoryQuantity(product) {
      const graphqlInventory = product.variants?.edges?.[0]?.node?.inventoryQuantity;
      if (graphqlInventory !== undefined && graphqlInventory !== null) return graphqlInventory;
      const directInventory = product.variants?.[0]?.inventoryQuantity;
      if (directInventory !== undefined && directInventory !== null) return directInventory;
      return 0;
    }

    function getAccessoryStatus(storeMappedProduct) {
      if (!storeMappedProduct || storeMappedProduct.length === 0) return 'deleted';
      const product = storeMappedProduct[0];
      const inventoryQuantity = getInventoryQuantity(product);
      const storeStatus = product.status?.toUpperCase();

      if (storeStatus === 'DELETED') return 'deleted';
      if (storeStatus === 'ARCHIVED') return 'archived';
      if (storeStatus === 'DRAFT') return 'drafted';
      if (storeStatus === 'ACTIVE' && inventoryQuantity > 0) return 'active';
      if (storeStatus === 'ACTIVE' && inventoryQuantity === 0) return 'out_of_stock';
      if (storeStatus === 'INACTIVE') return 'inactive';
      return 'inactive';
    }

    function shouldProcessProduct(storeMappedProduct, isNewAccessory) {
      if (!storeMappedProduct || storeMappedProduct.length === 0) {
        return { 
          process: !isNewAccessory, 
          reason: isNewAccessory ? 'No store product found - cannot create new accessory' : 'Store product not found' 
        };
      }
      const product = storeMappedProduct[0];
      const inventoryQuantity = getInventoryQuantity(product);
      const storeStatus = product.status?.toUpperCase();

      if (storeStatus === 'DELETED') return { process: false, reason: 'Store product is deleted' };
      if (isNewAccessory && inventoryQuantity === 0) return { process: false, reason: 'Store product has zero inventory' };
      return { process: true, reason: '' };
    }

    // ==================== STEP 1: Parse Excel Data ====================
    const resultObjects = createObjectsWithDynamicValues(exampleObject, worksheetData);
    const modelNumbers = resultObjects.map(acc => acc.modelNumber);
    // ==================== STEP 2: Parallel Fetch - Store Products + DB Accessories + Languages ====================
    
    const parallelStartTime = Date.now();
    
    const STORE_BATCH_SIZE = 100;
    const storeProductMap = new Map();
    
    // Prepare all parallel operations
    const parallelOps = [];
    
    // 1. Store products batching
    const storeBatches = [];
    for (let i = 0; i < modelNumbers.length; i += STORE_BATCH_SIZE) {
      const batch = modelNumbers.slice(i, i + STORE_BATCH_SIZE);
      storeBatches.push(
        Promise.all(
          batch.map(modelNumber => 
            this.productsService.getProductFromStoreFrontBulkUpload(req.body.region, modelNumber)
              .catch(() => [])
          )
        ).then(results => ({ batch, results }))
      );
    }
    parallelOps.push(Promise.all(storeBatches));
    
    // 2. Existing accessories query
    parallelOps.push(
      this.accessoryModel
        .find({
          modelNumber: { $in: modelNumbers },
          regions: { $all: exampleObject.regions },
          deletedAt: null,
        })
        .select('_id modelNumber accessoryName brand description model sku attributes regions compatibilityNotes')
        .populate('regions', 'regionName')
        .lean()
    );
    
    // 3. Languages query
    parallelOps.push(
      this.regionModel
        .findById(req.body.region)
        .select('language')
        .populate({ path: 'language', select: 'languageCode languageName _id' })
        .lean()
    );
    
    // Execute all parallel operations
    const [storeResults, existingAccessories, regionWiseLanguage] = await Promise.all(parallelOps);
    
    // Map store products
    storeResults.forEach(({ batch, results }) => {
      batch.forEach((modelNumber, idx) => storeProductMap.set(modelNumber, results[idx]));
    });
    
    // Map existing accessories
    const existingAccessoriesMap = new Map();
    existingAccessories.forEach(acc => existingAccessoriesMap.set(acc.modelNumber, acc));
  
    if (!regionWiseLanguage || !regionWiseLanguage.language) {
      throw new Error(`No languages found for region: ${req.body.region}`);
    }
    const allLanguages: any = regionWiseLanguage.language;
    const translate = new Translate({ key: process.env.GOOGLE_TRANSLATION_KEY });

    // ==================== STEP 3: Categorize & Collect Translation Needs ====================

    
    let newAccessoriesCount = 0;
    let updatedAccessoriesCount = 0;
    let duplicateAccessoriesCount = 0;
    let skippedAccessoriesCount = 0;
    
    const allAccessories = [];
    const bulkUpdateOps = [];
    const newAccessoriesData = []; // Will hold {accessory, translations} after translation
    const translationQueue = []; // Items needing translation: {accessory, index}

    // Process all accessories WITHOUT translations first
    for (let i = 0; i < resultObjects.length; i++) {
      const accessory = resultObjects[i];
      const { regions, modelNumber } = accessory;
      let accessoryName = accessory.accessoryName;
      const storeMappedProduct = storeProductMap.get(modelNumber);
      const existingAccessory = existingAccessoriesMap.get(modelNumber);

      // Case 1: No Store Product Found
      if (!storeMappedProduct || storeMappedProduct.length === 0) {
        if (existingAccessory) {
          
          // Ensure compatibilityNotes have IDs before updating
          if (accessory.compatibilityNotes && accessory.compatibilityNotes.length > 0) {
            // Case 1: New notes present in Excel - merge intelligently
            const existingNotes = existingAccessory.compatibilityNotes || [];
            const newNotes = accessory.compatibilityNotes;

            accessory.compatibilityNotes = mergeCompatibilityNotes(existingNotes, newNotes);
          } else {
            // Case 2: No notes in Excel (blank/removed) - clear them in DB
            accessory.compatibilityNotes = [];
          }
          
          updatedAccessoriesCount++;
          bulkUpdateOps.push({
            updateOne: {
              filter: { _id: existingAccessory._id },
              update: { $set: { ...accessory, status: 'deleted', storeMappedProduct: null } }
            }
          });
          allAccessories.push({
            accessoryName: existingAccessory.accessoryName,
            regions: existingAccessory.regions,
            isAdded: false,
            isUpdated: true,
            status: 'deleted',
            message: 'Store product not found - marked as deleted',
          });
        } else {
          skippedAccessoriesCount++;
          allAccessories.push({
            accessoryName: accessory.accessoryName,
            regions: regions,
            isAdded: false,
            isUpdated: false,
            message: 'No store product found - cannot create new accessory',
          });
        }
        continue;
      }

      // Update name from store
      if (storeMappedProduct.length > 0) {
        accessory.accessoryName = storeMappedProduct[0].title;
        accessoryName = storeMappedProduct[0].title;
      }

      // Case 2: Update Existing Accessory
      if (existingAccessory) {
        const { region, regions, category, subcategory, ...tempAccessory } = accessory;
        const incomingNotes = accessory.compatibilityNotes || [];
        const existingNotes = existingAccessory.compatibilityNotes || [];
        
        const tempExistingAccessory = {
          accessoryName: existingAccessory.accessoryName,
          brand: existingAccessory.brand,
          description: existingAccessory.description,
          model: existingAccessory.model,
          modelNumber: existingAccessory.modelNumber,
          sku: existingAccessory.sku,
          attributes: existingAccessory.attributes,
          compatibilityNotes: existingAccessory.compatibilityNotes,
        };

        const areEqual = areObjectsEqual(tempAccessory, tempExistingAccessory);
      

        if (!areEqual) {
          const processingCheck = shouldProcessProduct(storeMappedProduct, false);
          if (!processingCheck.process) {
            skippedAccessoriesCount++;
            allAccessories.push({
              accessoryName,
              regions: existingAccessory.regions,
              isAdded: false,
              isUpdated: false,
              message: processingCheck.reason,
            });
            continue;
          }

          const newStatus = getAccessoryStatus(storeMappedProduct);
          accessory.storeMappedProduct = storeMappedProduct[0];
          accessory.status = newStatus;
        
          
          //  PROPER HANDLING of compatibilityNotes
          if (incomingNotes.length > 0) {
         
            // New notes present - merge with IDs
            accessory.compatibilityNotes = mergeCompatibilityNotes(existingNotes, incomingNotes);

          } else {
   
            //  Blank Excel = clear DB
            accessory.compatibilityNotes = [];
        
          }
          
          
          updatedAccessoriesCount++;
          bulkUpdateOps.push({
            updateOne: {
              filter: { _id: existingAccessory._id },
              update: { $set: accessory }
            }
          });
          allAccessories.push({
            accessoryName,
            regions: existingAccessory.regions,
            isAdded: false,
            isUpdated: true,
            status: newStatus,
          });
        } else {
          duplicateAccessoriesCount++;
          allAccessories.push({
            accessoryName,
            regions: existingAccessory.regions,
            isAdded: false,
            isUpdated: false,
            message: 'Duplicate accessory - no changes',
          });
        }
      } 
      // Case 3: Create New Accessory (needs translation)
      else {
        const processingCheck = shouldProcessProduct(storeMappedProduct, true);
        if (!processingCheck.process) {
          skippedAccessoriesCount++;
          allAccessories.push({
            accessoryName,
            regions: regions,
            isAdded: false,
            isUpdated: false,
            message: processingCheck.reason,
          });
          continue;
        }

        const newStatus = getAccessoryStatus(storeMappedProduct);
        accessory.storeMappedProduct = storeMappedProduct[0];
        accessory.status = newStatus;
        
        // NEW: Ensure compatibilityNotes exists (even if empty)
        if (!accessory.compatibilityNotes) {
          accessory.compatibilityNotes = [];
        }
        
        newAccessoriesCount++;
        translationQueue.push({ accessory, accessoryName, regions, newStatus, index: newAccessoriesData.length });
        newAccessoriesData.push(null); // Placeholder
        allAccessories.push({
          accessoryName,
          regions: regions,
          isAdded: true,
          isUpdated: false,
          status: newStatus,
        });
      }
    }    
    // ==================== STEP 4: Batch Translations (Only for New Accessories) ====================
    if (translationQueue.length > 0) {
        
      // Collect all unique texts to translate
      const uniqueTexts = new Set();
      translationQueue.forEach(({ accessory, accessoryName }) => {
        uniqueTexts.add(accessoryName);
        uniqueTexts.add(accessory.description);
      });
      // Create translation cache
      const translationCache = new Map();
      
      // Translate all unique texts for all languages in parallel
      const TRANSLATION_BATCH = 50; // Google Translate API limit
      const textsArray = Array.from(uniqueTexts);
      
      for (const lang of allLanguages) {
        const langTranslations = new Map();
        
        for (let i = 0; i < textsArray.length; i += TRANSLATION_BATCH) {
          const batch = textsArray.slice(i, i + TRANSLATION_BATCH);
          
          try {
            const results = await translate.translate(batch, lang.languageCode);
            batch.forEach((text, idx) => {
              langTranslations.set(text, results[idx][0] || text);
            });
          } catch (error) {
            // console.error(`Translation error for ${lang.languageCode}:`, error.message);
            batch.forEach(text => langTranslations.set(text, text));
          }
        }
        
        translationCache.set(lang.languageCode, langTranslations);
      }
      
      // Apply translations to new accessories
      translationQueue.forEach(({ accessory, accessoryName, index }) => {
        const translations = allLanguages.map(({ languageName, languageCode, _id }) => {
          const langCache = translationCache.get(languageCode);
          return {
            languageName,
            value: [
              { accessoryName: langCache.get(accessoryName) || accessoryName },
              { description: langCache.get(accessory.description) || accessory.description },
            ],
            languageId: _id,
          };
        });
        
        accessory.translations = translations;
        newAccessoriesData[index] = accessory;
      });
    }

    // ==================== STEP 5: Execute Bulk Database Operations ====================
    const dbOperations = [];
    

    if (bulkUpdateOps.length > 0) {
      bulkUpdateOps.forEach((op, index) => {
        console.log(` [Update Op ${index + 1}]:`, {
          filter: op.updateOne.filter,
          compatibilityNotes: op.updateOne.update.$set.compatibilityNotes
        });
      });

      dbOperations.push(
        this.accessoryModel.bulkWrite(bulkUpdateOps, { ordered: false })
      );
    }

    if (newAccessoriesData.length > 0 && newAccessoriesData.filter(a => a !== null).length > 0) {
      const validNewAccessories = newAccessoriesData.filter(a => a !== null);



      dbOperations.push(
        this.accessoryModel.insertMany(validNewAccessories, { ordered: false })
      );
    }

    if (dbOperations.length > 0) {
      await Promise.all(dbOperations);
    }
    return {
      newAccessoriesCount,
      duplicateAccessoriesCount,
      updatedAccessoriesCount,
      skippedAccessoriesCount,
      allAccessories,
    };
  } catch (error) {
    console.error('Error in documentSaveAccesory:', error);
    throw new Error(`Failed to process accessories: ${error.message}`);
  }
  }

  /* async documentSaveResellerAccesory(file: any, req: any) {
    try {

      const exampleObject = req.body;
      console.log('Retailer ID:', exampleObject.retailerId);
      const retailerId = mongoose.Types.ObjectId.isValid(exampleObject.retailerId) ? exampleObject.retailerId : null;
      if (!retailerId) {
        throw new Error('Invalid retailerId');
      }
      const retailer: any = await this.retailerModel.findById(retailerId).lean();
      console.log(retailer);
      const workbook = XLSX.readFile(file.path);
      const sheetName = workbook.SheetNames[0];
      const worksheetData = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
      
  
      function fetchValueByHeader(row, header) {
        return row[header] || null;
      }
  
      function createObjectsWithDynamicValues(exampleObject, data) {
        const objectsWithDynamicValues = [];
        for (const row of data) {
          const newRowObject: any = {};
          for (const key in exampleObject) {
            const header = exampleObject[key];
            if (
              key === 'regions' ||
              key === 'category' ||
              key === 'subcategory'
            ) {
              // Fields like regions, category, and subcategory remain the same for all objects
              newRowObject[key] = exampleObject[key];
            } else if (key === 'attributes') {
              if (!Array.isArray(exampleObject.attributes)) {
                exampleObject.attributes = [exampleObject.attributes];
              }
              const newAttributes = [];
              for (const attribute of exampleObject.attributes) {
                const temp = JSON.parse(attribute);
                const value = fetchValueByHeader(row, temp.value);
                if (value !== null && value !== undefined && value !== '') {
                  newAttributes.push({ ...temp, value });
                }
              }
              if (newAttributes.length > 0) {
                newRowObject.attributes = newAttributes;
              }
            } else {
              const value = fetchValueByHeader(row, header);
              newRowObject[key] =
                value !== null && value !== undefined && value !== ''
                  ? value
                  : 'No data in sheet';
            }
          }
          objectsWithDynamicValues.push(newRowObject);
        }
        return objectsWithDynamicValues;
      }
  
      function areObjectsEqual(obj1, obj2) {
        // Simple deep equality check (replace with lodash.isEqual if needed)
        return JSON.stringify(obj1) === JSON.stringify(obj2);
      }
  
      const resultObjects = createObjectsWithDynamicValues(exampleObject, worksheetData);
      
      let newAccessoriesCount = 0;
      let updatedAccessoriesCount = 0;
      let duplicateAccessoriesCount = 0;
      const allAccessories = [];
      const finalObjects = [];

      await this.accessoryModel.updateMany(
        { 'retailers.retailerId': retailerId },
        { $pull: { retailers: { retailerId: retailerId } } },
      );
  
      for (const row of resultObjects) {
        
        const accessory = await this.accessoryModel.findOne({modelNumber:row.modelNumber}).lean();
        
        if(accessory){
          // Define a variable to store the price value
          let price = 0; // Default price value

          // Check the condition you want to use to set the price
          if (retailer.feedConfiguration.price !== undefined) {
            price = row[`${retailer.feedConfiguration.price}`]; // Set price to a different value based on the condition
          }

          // Update the accessory document
          const accUpdate = await this.accessoryModel.updateOne(
            { _id: accessory._id }, // Assuming accessory has a unique identifier _id
            {
              $addToSet: {
                retailers: {
                  retailerId: retailerId,
                  model: row[`${retailer.feedConfiguration.mapBy}`],
                  link: row[
                    `${retailer.feedConfiguration.redirectFieldName}`
                  ],
                  price: price,
                  status: true,
                },
              },
            },
          );
          console.log('Accessory updated:', accUpdate);
          

          finalObjects.push({
            retailerId: retailerId,
            retailerData: {
              accessory: accessory,
              model: row[`${retailer.feedConfiguration.mapBy}`],
              link: row[`${retailer.feedConfiguration.redirectFieldName}`],
              price: row[`${retailer.feedConfiguration.price}`],
            },
          });
        }
      }

      await this.retailerDataModel.deleteMany({
        retailerId: new mongoose.Types.ObjectId(retailerId),
      });
      await this.retailerDataModel.create(finalObjects);
  
      return {
        newAccessoriesCount,
        duplicateAccessoriesCount,
        updatedAccessoriesCount,
        allAccessories,
      };
    } catch (error) {
      console.error('Error in documentSaveAccesory:', error);
      throw new Error(`Failed to process accessories: ${error.message}`);
    }
  } */

  async findMatchedAccessoryUsingSubcategory(req: any) {
    let result;
    const noDataResultArray = [];
    const regionId = req.body.regionId;
    const page = req.body.page || 1;
    const pageSize = req.body.pageSize || 5;
    if (
      req.body.attributeArray.length === 0 &&
      req.body.attributeArraySort.length === 0
    ) {
      const subcategoryDetails = await this.subcategoryModel
        .findOne({
          subcategoryName: req.body.subcategoryName,
        })
        .lean();

      const accessoriesDetails = await this.accessoryModel
        .find({
          subcategory: subcategoryDetails._id,
          deletedAt: null,
          status: 'active',
          regions: { $in: regionId },
        })
        .skip((page - 1) * pageSize) // Skip documents on previous pages
        .limit(pageSize); // Limit the number of documents per page

      // Shuffle the result array
      const shuffledResult = accessoriesDetails.sort(() => Math.random() - 0.5);

      // Select the first 10 records from the shuffled array
      result = shuffledResult.slice(0, 10);

      noDataResultArray[0] = {
        subcategory: subcategoryDetails,
        accessories: result,
      };

      result = noDataResultArray;
    } else {
      const resultsArray = [];
      const pipeline = [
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
          $facet: {
            accessoryResult: [
              {
                $match: {
                  'subcategory.subcategoryName': req.body.subcategoryName,
                  $or: req.body.attributeArray,
                  'accessories.deletedAt': null,
                },
              },
              {
                $skip: (page - 1) * pageSize, // Skip documents on previous pages
              },
              {
                $limit: pageSize, // Limit the number of accessories per page
              },
            ],
            subcategoryResult: [
              {
                $match: {
                  'subcategory.subcategoryName': req.body.subcategoryName,
                },
              },
              {
                $limit: 1,
              },
              {
                $project: {
                  accessories: '$$ROOT',
                },
              },
            ],
          },
        },
        {
          $unwind: '$subcategoryResult',
        },
        {
          $replaceRoot: {
            newRoot: {
              subcategory: '$subcategoryResult.accessories.subcategory',
              accessories: '$accessoryResult',
            },
          },
        },
      ];
      result = await this.accessoryModel.aggregate(pipeline).exec();

      if (result.length === 0) {
        const subcategoryData = await this.subcategoryModel.findOne({
          subcategoryName: req.body.subcategoryName,
        });
        resultsArray.push({
          subcategory: subcategoryData,
          accessories: [],
        });
        result = resultsArray;
      } else {
        result[0].accessories = result[0].accessories.filter((accessory) =>
          accessory.regions.includes(regionId),
        );
      }
    }

    function countMatchingAttributes(accessory) {
      let count = 0;
      let SameAttributesMatch = 0;
      for (const attr of accessory.attributes) {
        const matchingAttribute = req.body.attributeArraySort
          .filter((b) => b?.attributeName == attr?.attributeName)
          .filter((a) => {
            const regex = new RegExp(a.value, 'i');
            return regex.test(attr.value);
          });
        if (matchingAttribute.length > 0) {
          count++;
          SameAttributesMatch += matchingAttribute.length;
        }
      }
      return { primary: count, secondary: SameAttributesMatch };
    }

    // Sort accessories based on matching attributes
    result[0].accessories.sort((a, b) => {
      const aMatchCount = countMatchingAttributes(a);
      const bMatchCount = countMatchingAttributes(b);
      return aMatchCount.primary != bMatchCount.primary
        ? bMatchCount.primary - aMatchCount.primary
        : bMatchCount.secondary - aMatchCount.secondary;
    });

    const attributeDynamic = await this.findMatchedAccessoryFilter(
      req.body.subcategoryName,
      req.body.attributeArraySort,
    );

    result[0].dynamicFilters = attributeDynamic;

    return result;
  }

  async findMatchedAccessoryFilter(
    subcategoryName: any,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    attributeArraySort: any,
  ) {
    try {
      const subcategoryData = await this.subcategoryModel
        .findOne({
          subcategoryName: subcategoryName,
        })
        .lean();

      const accessoriesForSubcategory = await this.accessoryModel
        .find({
          subcategory: subcategoryData._id,
          deletedAt: null,
        })
        .lean();
      const totalAttributeArray = [];
      accessoriesForSubcategory.map((i) => {
        totalAttributeArray.push(i.attributes);
      });

      const mergedArrayWithAttribute = totalAttributeArray;
      // totalAttributeArray.concat(attributeArraySort);

      const mergedArray = mergedArrayWithAttribute.reduce(
        (result, currentArray) => {
          return result.concat(currentArray);
        },
        [],
      );
      const newArray = [];
      for (const obj of mergedArray) {
        if (obj.value !== '') {
          const values = obj.value.split(/[,&]+/).map((value) => value.trim());

          for (const value of values) {
            newArray.push({
              attributeName: obj.attributeName,
              value,
              unit: obj.unit,
              _id: obj._id,
              translations: obj.translations,
            });
          }
        }
      }

      const resultArray = [];

      function partialMatch(str1, str2) {
        return str1.includes(str2) || str2.includes(str1);
      }

      for (const obj of newArray) {
        const updatedObj = { ...obj };
        updatedObj.count = 0;
        for (const otherObj of newArray) {
          if (
            obj.attributeName === otherObj.attributeName &&
            partialMatch(obj.value, otherObj.value)
          ) {
            updatedObj.count += 1;
          }
        }

        resultArray.push(updatedObj);
      }

      const uniqueCombinations = {};
      const transformedArray = resultArray.reduce(
        (result, { attributeName, value, count, translations }) => {
          const key = attributeName + value;
          if (!uniqueCombinations[key]) {
            uniqueCombinations[key] = true;
            result.push({ attributeName, value, count, translations });
          }
          return result;
        },
        [],
      );

      return transformedArray;
    } catch (error) {
      console.error('Error:', error);
      throw error;
    }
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



  async getAllBrand (limit: number= 100){
    try {
      
      const topBrands = await this.accessoryModel.aggregate([
        { $match: { deletedAt: null } },
        { $group: { _id: "$brand", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: limit }
      ]);
      
     
     
      const brandList = topBrands
        .map(item => ({ brandName: item._id }))
        .filter(brand => brand.brandName != null && brand.brandName !== '');
    
      return brandList;
    } catch (error) {
      console.error('Error fetching top brands:', error);
      return [];
    }
  }

  async updateProductStatusFromShopify(
    data: any,
  ) {
  	
      if (!data || !data.admin_graphql_api_id) {
        throw new HttpException('Invalid data', HttpStatus.BAD_REQUEST);
      }
    
      const productGQLId = data.admin_graphql_api_id;
      const accessory: any = await this.accessoryModel.findOne({"storeMappedProduct.id":productGQLId}).exec();

      if (!accessory) {
        throw new HttpException('Accessory not found', HttpStatus.OK);
      }
      
      accessory.status = data.status;
      accessory.storeMappedProduct.status =  data.status;
      await accessory.save();
      return accessory;
  }

  
}

import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Retailer, RetailerDocument } from 'src/retailers/retailers.schema';
import {
  RetailerData,
  RetailerDataDocument,
} from 'src/retailers/retailerData.schema';
import { Model } from 'mongoose';
import { formatDate } from 'src/services/common.services';
import * as mongoose from 'mongoose';
import * as xlsx from 'xlsx';
import { Accessory, AccessoryDocument } from 'src/accessory/accessory.schema';

@Injectable()
export class RetailersService {
  constructor(
    @InjectModel(Retailer.name)
    private retailerModel: Model<RetailerDocument>,
    @InjectModel(RetailerData.name)
    private retailerDataModel: Model<RetailerDataDocument>,
    @InjectModel(Accessory.name)
    private accessoryModel: Model<AccessoryDocument>,
  ) {}

  async create(req: any, file: any): Promise<any> {
    try {
      req.body.createdBy = req.user._id;
      req.body.retailerRegion = new mongoose.Types.ObjectId(
        req.body.retailerRegion,
      );
      if (req.body.isFeed === 'true') {
        const headers = await this.getFileHeaders(file.path);

        const lowerCaseHeaders = headers.map((header) =>
          header.trim().toLowerCase(),
        );

        if (
          lowerCaseHeaders.includes('modelnumber') &&
          lowerCaseHeaders.includes('link')
        ) {
          const retailerFile = file.filename;
          const retailerFileUrl = `retailersFile/${retailerFile}`;

          // Initialize feedConfiguration if it's not defined
          if (!req.body.feedConfiguration) {
            req.body.feedConfiguration = {};
          }
          req.body.feedConfiguration.excelSheet = retailerFileUrl;
          req.body.feedConfiguration.mapBy = headers[0];
          req.body.feedConfiguration.redirectFieldName = headers[1];
          if (lowerCaseHeaders.includes('price')) {
            req.body.feedConfiguration.price = headers[2];
          }
        } else {
          throw new HttpException(
            'Retailer sheet is not in the proper format. It must contain modelNumber and Link headers.',
            HttpStatus.OK,
          );
        }
      }
      const retailer: any = new this.retailerModel(req.body);
      return retailer.save();
    } catch (error) {
      throw error;
    }
  }

  async retailerFileHeadersCheck(req: any, file: any): Promise<any> {
    try {
      const headers = await this.getFileHeaders(file.path);

      const lowerCaseHeaders = headers.map((header) =>
        header.trim().toLowerCase(),
      );
      if (
        !(
          lowerCaseHeaders.includes('modelnumber') &&
          lowerCaseHeaders.includes('link')
        )
      ) {
        throw new HttpException(
          'Retailer sheet is not in the proper format. It must contain modelNumber and Link headers.',
          HttpStatus.OK,
        );
      }
      return;
    } catch (error) {
      throw error;
    }
  }

  async getFileHeaders(filePath: string): Promise<string[]> {
    try {
      const workbook = xlsx.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const headers: string[] = [];
      const range = xlsx.utils.decode_range(worksheet['!ref']);

      for (let C = range.s.c; C <= range.e.c; C++) {
        const cellAddress = xlsx.utils.encode_cell({ r: 0, c: C });
        headers.push(worksheet[cellAddress].v);
      }

      return headers;
    } catch (error) {
      throw error;
    }
  }

  async retailerMapping(id: string) {
    try {
      const retailer: any = await this.retailerModel.findById(id).lean();
      const retailerRegion = retailer.retailerRegion;
      const filePath = retailer.feedConfiguration.excelSheet;
      const workbook = await xlsx.readFile(filePath);
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const excelSheetData = xlsx.utils.sheet_to_json(sheet);
      const accessoryData: any = await this.accessoryModel
        .find({
          deletedAt: null,
          regions: new mongoose.Types.ObjectId(retailerRegion),
        })
        .lean();
      const finalObjects = [];

      // Update all documents in the "Accessory" collection
      await this.accessoryModel.updateMany(
        { 'retailers.retailerId': id },
        { $pull: { retailers: { retailerId: id } } },
      );

      for (const row of excelSheetData) {
        for (const accessory of accessoryData) {
          if (
            row[`${retailer.feedConfiguration.mapBy}`] ===
            accessory['modelNumber']
          ) {
            const retailerId = new mongoose.Types.ObjectId(id);

            // Define a variable to store the price value
            let price = 0; // Default price value

            // Check the condition you want to use to set the price
            if (retailer.feedConfiguration.price !== undefined) {
              price = row[`${retailer.feedConfiguration.price}`]; // Set price to a different value based on the condition
            }

            // Update the accessory document
            await this.accessoryModel.updateOne(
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
            finalObjects.push({
              retailerId: new mongoose.Types.ObjectId(id),
              retailerData: {
                accessory: accessory,
                model: row[`${retailer.feedConfiguration.mapBy}`],
                link: row[`${retailer.feedConfiguration.redirectFieldName}`],
                price: row[`${retailer.feedConfiguration.price}`],
              },
            });
          }
        }
      }

      await this.retailerDataModel.deleteMany({
        retailerId: new mongoose.Types.ObjectId(id),
      });
      await this.retailerDataModel.create(finalObjects);
      return;
    } catch (error) {
      throw error;
    }
  }

  async getRetailers(
    page: number,
    limit: number,
    sort: string,
    search: string,
    sortBy: string,
    retailerRegion: string,
    req: any,
  ): Promise<any> {
    const skip = (page - 1) * limit;
    const filter = {};

    const sortOptions: any = { retailerName: 1 };

    if (sort) {
      sortOptions[sort] = sortBy === 'asc' ? -1 : 1;
    }

    if (search) {
      filter['retailerName'] = { $regex: search, $options: 'i' };
    }

    if (retailerRegion) {
      filter['retailerRegion'] = new mongoose.Types.ObjectId(retailerRegion);
    }

    if (!req.user.isAdmin)
      if (req.user.overview.isUserForRetailer) {
        // Check user role and apply appropriate filters
        filter['_id'] = new mongoose.Types.ObjectId(
          req.user.overview.retailerForThisUser,
        );
      } else if (!req.user.overview.isUserForRetailer) {
        // If the user is for a specific retailer, filter by user and retailer ID.
        filter['retailerRegion'] = {$in: req.user.overview.region}
        
       /*  new mongoose.Types.ObjectId(
          req.user.overview.region[0],
        ); */
      }

    const retailersQuery = this.retailerModel
      .find(filter)
      .sort(sortOptions)
      .populate('retailerRegion')
      .populate('createdBy')
      .skip(skip)
      .limit(limit);

    const retailersPromise = retailersQuery.exec();
    const totalCountPromise = this.retailerModel.countDocuments(filter).exec();

    const [result, totalCount] = await Promise.all([
      retailersPromise,
      totalCountPromise,
    ]);

    const data = result.map((retailers: any) => {
      const formattedCreatedAt = formatDate(retailers.createdAt);
      const formattedUpdatedAt = formatDate(retailers.updatedAt);
      return {
        ...retailers.toObject(),
        createdAt: formattedCreatedAt,
        updatedAt: formattedUpdatedAt,
      };
    });

    return { data, totalCount };
  }


  async getAllRetailerData(
  page: number,
  limit: number,
  sort: string,
  search: string,
  sortBy: string,
  id: string,
  retailerRegionId: string,
): Promise<any> {
 
  const retailerValid = await this.retailerModel.findOne({
    _id: new mongoose.Types.ObjectId(id),
    retailerRegion: new mongoose.Types.ObjectId(retailerRegionId),
  });

  if (!retailerValid) {
    throw new HttpException('Retailer not found', HttpStatus.NOT_FOUND);
  }

  
  const pageNum = Number(page) || 1;
  const limitNum = Number(limit) || 10;
  const skip = (pageNum - 1) * limitNum;

 
  const filter: any = { retailerId: new mongoose.Types.ObjectId(id) };

  
  if (search && search.trim()) {
    filter.$or = [
      {
        'retailerData.accessory.accessoryName': {
          $regex: search.trim(),
          $options: 'i',
        }
      },
      {
        'retailerData.accessory.modelNumber': {
          $regex: search.trim(),
          $options: 'i',
        }
      },
      {
        'retailerData.accessory.sku': {
          $regex: search.trim(),
          $options: 'i',
        }
      },
      {
        'retailerData.accessory.brand': {
          $regex: search.trim(),
          $options: 'i',
        }
      }
    ];
  }

  // Set sort options
  const sortOptions: any = {};
  if (sort && sortBy) {
    sortOptions[sort] = sortBy.toLowerCase() === 'asc' ? 1 : -1;
  } else {
    sortOptions.createdAt = -1; 
  }

  // console.log('Query filter:', JSON.stringify(filter));
  // console.log('Sort options:', sortOptions);
  // console.log('Pagination:', { page: pageNum, limit: limitNum, skip });

  try {
    // Execute queries in parallel
    const [result, totalCount] = await Promise.all([
      this.retailerDataModel
        .find(filter)
        .sort(sortOptions)
        .populate('retailerId')
        .skip(skip)
        .limit(limitNum)
        .exec(),
      this.retailerDataModel.countDocuments(filter).exec(),
    ]);

    // console.log('Found records:', result.length);
    // console.log('Total count:', totalCount);

    
    const data = result.map((retailers: any) => {
      const formattedCreatedAt = formatDate(retailers.createdAt);
      const formattedUpdatedAt = formatDate(retailers.updatedAt);
      return {
        ...retailers.toObject(),
        createdAt: formattedCreatedAt,
        updatedAt: formattedUpdatedAt,
      };
    });

    return { 
      data, 
      totalCount,
      currentPage: pageNum,
      perPage: limitNum,
      totalPages: Math.ceil(totalCount / limitNum)
    };
  } catch (error) {
    console.error('Database query error:', error);
    throw new HttpException('Database query failed', HttpStatus.INTERNAL_SERVER_ERROR);
  }
}
  async getRetailerById(id: string): Promise<any> {
    const retailer: any = await this.retailerModel
      .findById(id)
      .populate('retailerRegion')
      .populate('createdBy')
      .lean();
    if (!retailer) {
      throw new HttpException('retailer not found', HttpStatus.OK);
    }
    return retailer;
  }

  async updateRetailerById(
    id: string,
    req: any,
    file: any,
  ): Promise<RetailerDocument> {
    const retailer: any = await this.retailerModel.findById(id).exec();

    if (!retailer) {
      throw new HttpException('retailer not found', HttpStatus.OK);
    }

    if (req.body.retailerRegion) {
      req.body.retailerRegion = new mongoose.Types.ObjectId(
        req.body.retailerRegion,
      );
    }

    if (req.body.isFeed === 'true') {
      const headers = await this.getFileHeaders(file.path);

      const lowerCaseHeaders = headers.map((header) =>
        header.trim().toLowerCase(),
      );

      if (
        lowerCaseHeaders.includes('modelnumber') &&
        lowerCaseHeaders.includes('link')
      ) {
        const retailerFile = file.filename;
        const retailerFileUrl = `retailersFile/${retailerFile}`;

        // Initialize feedConfiguration if it's not defined
        if (!req.body.feedConfiguration) {
          req.body.feedConfiguration = {};
        }
        req.body.feedConfiguration.excelSheet = retailerFileUrl;
        req.body.feedConfiguration.mapBy = headers[0];
        req.body.feedConfiguration.redirectFieldName = headers[1];
        if (lowerCaseHeaders.includes('price')) {
          req.body.feedConfiguration.price = headers[2];
        }
      } else {
        throw new HttpException(
          'Retailer sheet is not in the proper format. It must contain modelNumber and Link headers.',
          HttpStatus.OK,
        );
      }
    }

    Object.assign(retailer, req.body);
    retailer.lastmodifiedby = req.user._id;
    return await retailer.save();
  }

  async updateRetailerDataById(
    id: string,
    req: any,
  ): Promise<RetailerDocument> {
    const retailerData: any = await this.retailerDataModel.findById(id).exec();

    if (!retailerData) {
      throw new HttpException('Retailer data not found', HttpStatus.OK);
    }
    const accessoryId = retailerData.retailerData.accessory._id;
    const retailerId = retailerData.retailerId;

    if (req.body.statusForRetailer === 'inactive')
      await this.accessoryModel.findOneAndUpdate(
        {
          _id: accessoryId,
          'retailers.retailerId': retailerId,
        },
        {
          $set: { 'retailers.$.status': false },
        },
      );

    if (req.body.statusForRetailer === 'active')
      await this.accessoryModel.updateOne(
        {
          _id: accessoryId,
          'retailers.retailerId': retailerId,
        },
        {
          $set: { 'retailers.$.status': true },
        },
      );

    Object.assign(retailerData, req.body);

    return await retailerData.save();
  }

  async deleteRetailerById(id: string): Promise<any> {
    const retailer: any = await this.retailerModel.findById(id);

    if (!retailer) {
      throw new HttpException('retailer not found', HttpStatus.OK);
    }

    await this.retailerModel.findByIdAndDelete(id);
    return;
  }

  async deleteRetailerData(id: string): Promise<any> {
    const retailerData: any = await this.retailerDataModel.findById(id);

    if (!retailerData) {
      throw new HttpException('Retailer data not found', HttpStatus.OK);
    }

    const accessoryId = retailerData.retailerData.accessory._id;
    const retailerId = retailerData.retailerId;

    await this.accessoryModel.findOneAndUpdate(
      {
        _id: accessoryId,
        'retailers.retailerId': retailerId,
      },
      {
        $set: { 'retailers.$.status': false },
      },
    );

    await this.retailerDataModel.findByIdAndDelete(id);
    return;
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
      const workbook = xlsx.readFile(file.path);
      const sheetName = workbook.SheetNames[0];
      const worksheetData = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName]);
      
  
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
            retailerId: new mongoose.Types.ObjectId(retailerId),
            retailerData: {
              accessory: accessory,
              model: row[`${retailer.feedConfiguration.mapBy}`],
              link: row[`${retailer.feedConfiguration.redirectFieldName}`],
              price: row[`${retailer.feedConfiguration.price}`],
            },
          });
          newAccessoriesCount++;
        }
      }

      await this.retailerDataModel.deleteMany({
        retailerId: new mongoose.Types.ObjectId(retailerId),
      });
      await this.retailerDataModel.create(finalObjects);
  
      return {
        newAccessoriesCount,
        allAccessories,
      };
    } catch (error) {
      console.error('Error in documentSaveAccesory:', error);
      throw new Error(`Failed to process accessories: ${error.message}`);
    }
  } */

  async documentSaveResellerAccesory(file: any, req: any) {
    try {
      const exampleObject = req.body;
      console.log('Retailer ID:', exampleObject);
      
      const retailerId = mongoose.Types.ObjectId.isValid(exampleObject.retailerId)
        ? exampleObject.retailerId
        : null;

      if (!retailerId) {
        throw new Error('Invalid retailerId');
      }

      const retailer: any = await this.retailerModel
        .findById(retailerId);
      
      const updatedFeedConfiguration: any = {};
      if (exampleObject['modelNumber'] !== undefined) {
        updatedFeedConfiguration.mapBy = exampleObject['modelNumber'];
      }
      if (exampleObject['link'] !== undefined) {
        updatedFeedConfiguration.redirectFieldName = exampleObject['link'];
      }
      if (exampleObject['price'] !== undefined) {
        updatedFeedConfiguration.price = exampleObject['price'];
      }
      if (file !== undefined) {
        updatedFeedConfiguration.excelSheet = file.path;
      }
      if (Object.keys(updatedFeedConfiguration).length > 0) {
        retailer.feedConfiguration = updatedFeedConfiguration;
        await retailer.save(); // Await save for async operation
      }

      const workbook = xlsx.readFile(file.path);
      const sheetName = workbook.SheetNames[0];
      const worksheetData = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName]);
      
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
              newRowObject[key] = exampleObject[key];
            } else if (key === 'attributes') {
              if (!Array.isArray(exampleObject.attributes)) {
                exampleObject.attributes = [exampleObject.attributes];
              }
              const newAttributes = [];
              for (const attribute of exampleObject.attributes) {
                const temp = JSON.parse(attribute);
                const value = fetchValueByHeader(row, temp.value);
                if (
                  value !== null &&
                  value !== undefined &&
                  value !== ''
                ) {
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
                  : '';
            }
          }
          objectsWithDynamicValues.push(newRowObject);
        }
        return objectsWithDynamicValues;
      }

      const resultObjects = createObjectsWithDynamicValues(
        exampleObject,
        worksheetData,
      );
      // 1. Extract all unique model numbers from Excel data

      let modelNumbers = [];
      if(retailer.ignoreNumberInModel) {
        modelNumbers = [
          ...new Set(resultObjects.map((r) => r.modelNumber.split("-")[0])),
        ];
      }else{
        modelNumbers = [
          ...new Set(resultObjects.map((r) => r.modelNumber)),
        ];
      }
      

      // 2. Fetch ALL matching accessories in a single query
      const accessories = await this.accessoryModel
        .find({ regions:{$in:[retailer.retailerRegion]} , modelNumber: { $in: modelNumbers } })
        .lean();

      const accessoryMap = new Map();
      for (const acc of accessories) {
        accessoryMap.set(acc.modelNumber, acc);
      }

      let newAccessoriesCount = 0;

      const bulkUpdateOps = [];
      const finalObjects = [];

      // Clear retailer data first
      await this.accessoryModel.updateMany(
        { 'retailers.retailerId': retailerId },
        { $pull: { retailers: { retailerId } } },
      );
      
      for (const row of resultObjects) {
        console.log('Processing row:', row);
        let modelNumber = row.modelNumber;
        let sku = row.sku;
        if(retailer.ignoreNumberInModel) {
          modelNumber = modelNumber.split("-")[0];
          sku = sku? sku.toString().split("-")[0] : null;
        }
      
        const accessory = accessoryMap.get(modelNumber);

        if (accessory) {
          let price = 0;
          if (retailer.feedConfiguration?.price) {
            price = row.price;
          }

          // Prepare bulk update
          bulkUpdateOps.push({
            updateOne: {
              filter: { _id: accessory._id },
              update: {
                $addToSet: {
                  retailers: {
                    retailerId,
                    model: modelNumber,
                    link: row.link,
                    price,
                    status: true,
                  },
                },
              },
            },
          });

          finalObjects.push({
            retailerId: new mongoose.Types.ObjectId(retailerId),
            retailerData: {
              accessory: accessory,
              model: modelNumber,
              link: row.link,
              price: price,
              sku: sku,
            },
          });

          newAccessoriesCount++;
        }
      }
     
      if (bulkUpdateOps.length > 0) {
        await this.accessoryModel.bulkWrite(bulkUpdateOps);
      }

      await this.retailerDataModel.deleteMany({
        retailerId: new mongoose.Types.ObjectId(retailerId),
      });

      if (finalObjects.length > 0) {
        await this.retailerDataModel.insertMany(finalObjects);
      }

      return {
        newAccessoriesCount,
      }; 
    } catch (error) {
      console.error('Error in documentSaveAccesory:', error);
      throw new Error(
        `Failed to process accessories: ${error.message}`,
      );
    }
  }

}

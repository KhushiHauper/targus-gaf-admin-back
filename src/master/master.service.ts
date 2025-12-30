
import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { CreateMasterDto } from './dto/create-master.dto';
import { InjectModel } from '@nestjs/mongoose';
import { Master, MasterDocument } from './master.schema';
import { Model } from 'mongoose';
import { Product, ProductDocument } from '../products/products.schema';
import { markAsUntransferable } from 'worker_threads';
import { attr } from 'cheerio/dist/commonjs/api/attributes';
import mongoose from 'mongoose';

@Injectable()
export class MasterService {
  constructor(
    @InjectModel(Master.name)
    private readonly masterModel: Model<MasterDocument>,
    @InjectModel(Product.name)
    private productModel: Model<ProductDocument>,
  ) { }

  async create(createMasterDto: CreateMasterDto, req): Promise<Master> {

    try {


      if (createMasterDto.keyword) {
        const existingKeyword = await this.masterModel.findOne({
          keyword: createMasterDto.keyword,
        });

        if (existingKeyword) {
          throw new HttpException(
            'This keyword is already used for another model. Please try a different keyword.',
            HttpStatus.CONFLICT,
          );
        }
      }

      if (!createMasterDto.masterModel ||
        (!createMasterDto.masterModel.id && !createMasterDto.masterModel._id) ||
        !createMasterDto.masterModel.displayName) {
        throw new HttpException(
          'Master model is required.',
          HttpStatus.BAD_REQUEST,
        );
      }

      if (!createMasterDto.selecteAttributes ||
        !Array.isArray(createMasterDto.selecteAttributes) ||
        createMasterDto.selecteAttributes.length === 0) {
        throw new HttpException(
          'Please select at least one attribute to proceed.',
          HttpStatus.BAD_REQUEST,
        );
      }


      // const product = await this.productModel.findById(createMasterDto.masterModel);
      // console.log(product, 'product');

      // if (!product) {
      //   throw new HttpException('Product not found', HttpStatus.NOT_FOUND);
      // }

      // const existing = await this.masterModel.findOne({
      //   modelNumber: product.modelNumber,
      // });

      // console.log(existing, 'existing');

      // if (existing) {
      //   throw new HttpException(
      //     'Master with this model number already exists',
      //     HttpStatus.CONFLICT,
      //   );
      // }
      const currentDate = new Date();
      // // Remove unwanted fields if needed
      // const productData = product.toObject();
      // // delete productData._id;
      // const productID = productData._id;
      // delete productData._id;
      // delete productData.productImages;
      // delete productData.warranty
      // delete productData.sku
      // delete productData.displayName
      // delete productData.description
      // delete productData.deletedAt
      // delete productData.productName
      // delete productData.modelNumber

      const processedPowerGroups = createMasterDto.powerGroups ?
        createMasterDto.powerGroups.map(item => {
          // Remove last occurrence of (number) pattern
          return item.replace(/\s*\(\d+\)\s*$/, '').trim();
        }) : [];


      const masterData = {
        // ...productData,
        // masterModel: productID,
        // isMaster: true,
        adminID: req.user.overview.role._id,
        // modelNumbers: createMasterDto.modelNumbers,
        keyword: createMasterDto.keyword,
        masterModel: { id: createMasterDto.masterModel.id || createMasterDto.masterModel._id, displayName: createMasterDto.masterModel.displayName },
        brandName: createMasterDto.brandName,
        productFamily: createMasterDto.productFamily,
        selectedProductGroup: createMasterDto.selectedProductGroup,
        selecteAttributes: createMasterDto.selecteAttributes,
        ProductInfo: createMasterDto.ProductInfo,
        powerGroups: processedPowerGroups,
        createdAt: currentDate,
        updatedAt: currentDate,
      };

      const newMaster = new this.masterModel(masterData);
      const savedMaster = await newMaster.save();
      // console.log(savedMaster, 'savedMaster');

      if (createMasterDto.ProductInfo && Array.isArray(createMasterDto.ProductInfo)) {
        const productIds = createMasterDto.ProductInfo;
        // console.log(productIds, 'productIds');

        if (productIds.length > 0) {
          const result = await this.productModel.updateMany(
            { _id: { $in: productIds } },
            {
              $set: {
                isMasterchild: true,
              }
            }
          );

          // console.log(`Updated ${result.modifiedCount} products with isMasterChild: true`);
        }
      }
      // console.log("savedMaster", savedMaster);
      return savedMaster;

    } catch (error) {
      throw new HttpException(
        error.message || 'Failed to create master',
        error.status || HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

 
async getMasters(
    page: number,
    limit: number,
    sort: string,
    search: string,
    status: string,
    sortBy: string,
    brand: string,
  ): Promise<any> {
    const skip = (page - 1) * limit;
    const filter: Record<string, any> = {
      deletedAt: null,
    };

    const sortOptions: any = { createdAt: -1 };

    // Handle sorting for different columns
    if (sort) {
      const sortDirection = sortBy === 'asc' ? 1 : -1;
      
      switch (sort) {
        case 'brandName':
          sortOptions['brandName'] = sortDirection;
          break;
        case 'masterModel':
          // Sort by master model display name (nested field)
          sortOptions['masterModel.displayName'] = sortDirection;
          break;
        default:
          sortOptions[sort] = sortDirection;
          break;
      }
      
      // Remove default createdAt sort when custom sort is applied
      delete sortOptions.createdAt;
    }

    if (search) {
      filter.$or = [
        { keyword: { $regex: search, $options: 'i' } },
        { modelNumbers: { $elemMatch: { $regex: search, $options: 'i' } } }
      ];
    }


    if (status) {
      filter['status'] = { $eq: status };
    }
    
    if (brand && brand.trim() !== '') {
      const brandList = brand.split(',').map(b => b.trim());
      filter['brandName'] = { $in: brandList };
    }

    const masterQuery = this.masterModel
      .find(filter)
      .sort(sortOptions)
      .skip(skip)
      .limit(limit);

    const masterPromise = masterQuery.exec();
    const totalCountPromise = this.masterModel.countDocuments(filter).exec();

    const [masters, totalCount] = await Promise.all([
      masterPromise,
      totalCountPromise,
    ]);


    // Get product details for each master
    const enhancedData = await Promise.all(
      masters.map(async (master) => {

        let softDeletedProductsCount = 0;
        let softDeletedProductIds: string[] = [];

        if (master.ProductInfo && Array.isArray(master.ProductInfo)) {
          // Get all product IDs from ProductInfo array
          const productIds = master.ProductInfo;

          if (productIds.length > 0) {
            // Find products that are soft deleted (have deletedAt field)
            const softDeletedProducts = await this.productModel
              .find({
                _id: { $in: productIds },
                deletedAt: { $ne: null }
              })
              .select('_id')
              .exec();

            softDeletedProductsCount = softDeletedProducts.length;
            softDeletedProductIds = softDeletedProducts.map(product => product._id.toString());
          }
        }

        return {
          ...master.toObject(),
          softDeletedProducts: {
            count: softDeletedProductsCount,
            ids: softDeletedProductIds
          }
        }
      })
    );

    // console.log(enhancedData, "getMAster")

    return { data: enhancedData, totalCount };
  }


  async updateMasterById(
    id: string,
    updateMasterDto: any,
    req: any,
  ): Promise<MasterDocument> {

    const master: any = await this.masterModel.findById(id).exec();
    if (!master) {
      throw new Error('Master document not found');
    }

    if (updateMasterDto.keyword && updateMasterDto.keyword !== master.keyword) {
      const existingMasterWithKeyword = await this.masterModel.findOne({
        keyword: updateMasterDto.keyword,
        _id: { $ne: id } // Exclude current master from search
      }).exec();

      if (existingMasterWithKeyword) {
        throw new Error('The specified keyword is already assigned to another master model. Please select an alternative keyword.');
      }
    }

    if (updateMasterDto.masterModel && (updateMasterDto.masterModel.id || updateMasterDto.masterModel._id)) {
      // If current document has MasterDeleted: true, set it to false
      if (master.MasterDeleted === true) {
        master.MasterDeleted = false;
      }
    }

     const processedPowerGroups = updateMasterDto.powerGroups ?
        updateMasterDto.powerGroups.map(item => {
          // Remove last occurrence of (number) pattern
          return item.replace(/\s*\(\d+\)\s*$/, '').trim();
        }) : [];

    master.lastmodifiedby = req.user._id;
    master.keyword = updateMasterDto.keyword;
    master.masterModel = { id: updateMasterDto.masterModel.id || updateMasterDto.masterModel._id, displayName: updateMasterDto.masterModel.displayName };
    //brandName: updateMasterDto.brandName,
    //productFamily: updateMasterDto.productFamily,
    master.selectedProductGroup = updateMasterDto.selectedProductGroup;
    master.selecteAttributes = updateMasterDto.selecteAttributes;
    master.powerGroups =  processedPowerGroups;

    const existingProductInfo = master.ProductInfo || [];
    const newProductInfo = updateMasterDto.ProductInfo || [];
    
    // Combine existing and new product IDs
    const allProductIds = [...existingProductInfo, ...newProductInfo];
    
    // Remove product IDs from deletedChildModel array if they exist there
    if (master.deletedChildModel && Array.isArray(master.deletedChildModel)) {
      // Convert product IDs to strings for comparison
      const productIdsAsStrings = allProductIds.map(id => id.toString());
      
      master.deletedChildModel = master.deletedChildModel.filter(deletedId => 
        !productIdsAsStrings.includes(deletedId.toString())
      );
    }
    
    master.ProductInfo = allProductIds;
    const updatedMaster = await master.save();

    if (updatedMaster.ProductInfo && Array.isArray(updatedMaster.ProductInfo)) {
      const productIds = updatedMaster.ProductInfo;
      // console.log(productIds, 'productIds');

      if (productIds.length > 0) {

        await this.productModel.updateMany(
          { _id: { $in: productIds } },
          {
            $set: {
              isMasterchild: true,
            }
          }
        );
      }
    }

    return updatedMaster;
  }



  async getMasterById(id: string): Promise<any> {
    const master: any = await this.masterModel
      .findById(id)
      .populate('adminID')
      .lean()
      .exec();

    if (!master) {
      throw new HttpException('Master not found', HttpStatus.NOT_FOUND);
    }

    const productIds = master.ProductInfo || [];
    //  console.log(productIds, "productIds")


    const productData = await this.productModel
      .find({ _id: { $in: productIds } })
      .select('attributes isMasterchild modelNumber displayName')
      .lean()
      .exec();

    const masterProductData = await this.productModel
      .findOne({ _id: master.masterModel.id })
      .select('attributes modelNumber displayName')
      .lean()
      .exec();


    const removedProductIds = master.removedproduct || [];
    const removedProductData = await this.productModel
      .find({ _id: { $in: removedProductIds } })
      .select('_id isMasterchild displayName modelNumber attributes')
      .lean()
      .exec();

    
    const deletedChildModelIds = master.deletedChildModel || [];
    const deletedChildModelData = await this.productModel
      .find({ _id: { $in: deletedChildModelIds } })
      .select('_id isMasterchild displayName modelNumber attributes')
      .lean()
      .exec();

    const productCount = master.ProductInfo?.length || 0;

    const productFamilyCount = await this.productModel.countDocuments({
      brand: master.brandName,
      familyName: master.selectedProductGroup.label,
      $or: [
        { isMasterchild: { $exists: false } },
        { isMasterchild: false }
      ]
    });

    const enhancedMaster = {
      ...master,
      productData: productData,
      syncAttributeselected: master.masterModel.syncAttributeselected,

      productCount: productCount,
      masterModel: masterProductData,
      productFamilyCount: productFamilyCount,
      removedProductData: removedProductData,
      deletedChildModelData: deletedChildModelData, // New field added
    };


    return enhancedMaster;
  }


  async deleteMaster(id: string): Promise<any> {
    const master = await this.masterModel.findById(id);

    if (!master) {
      throw new HttpException('Master not found', HttpStatus.NOT_FOUND);
    }


    if (master.ProductInfo && master.ProductInfo.length > 0) {
      const productIds = master.ProductInfo;

      await this.productModel.updateMany(
        {
          _id: { $in: productIds },
          isMasterchild: true
        },
        {
          $set: { isMasterchild: false }
        }
      );
    }

    await this.masterModel.findByIdAndDelete(id);
    return { message: 'Master deleted successfully' };
  }


  async restoreById(
    id: string,
    selectedProduct: string[],
  ): Promise<any> {
    // console.log(`Starting restore process for master ID: ${id}`);


    const master = await this.masterModel.findById(id).exec();

    if (!master) {
      console.error(`Master document not found for ID: ${id}`);
      throw new Error('Master document not found');
    }



    // Check if removedProduct array exists
    if (!master.removedproduct || master.removedproduct.length === 0) {
      console.log('No removed products found to restore');
      return master;
    }

    const productsToRestore = [];

    // Check each product ID in removedProduct array (string IDs)
    master.removedproduct.forEach((productId) => {
      if (selectedProduct.includes(productId)) {
        // console.log(`Product ID ${productId} found in removedProduct - will be restored`);
        productsToRestore.push(productId);
      }
    });

    if (productsToRestore.length === 0) {
      // console.log('No matching product IDs found in removedProduct array');
      return master;
    }

    // console.log(`Restoring ${productsToRestore.length} product IDs`);

    // Initialize ProductInfo array if it doesn't exist
    if (!master.ProductInfo) {
      master.ProductInfo = [];
    }

    // Add product IDs to ProductInfo (as strings)
    master.ProductInfo.push(...productsToRestore);

    // Remove restored product IDs from removedProduct array
    master.removedproduct = master.removedproduct.filter(productId =>
      !selectedProduct.includes(productId)
    );

    // Save the updated master document
    const updatedMaster = await master.save();
    await this.productModel.updateMany(
      { _id: { $in: productsToRestore } },
      { $set: { isMasterchild: true } }
    );

    // console.log(updatedMaster , "updatedMaster")

    return updatedMaster;
  }





  async productRemoved(masterId: string, ids: string[]): Promise<any> {
    const master = await this.masterModel.findById(masterId);
    if (!master) {
      throw new HttpException('Master not found', HttpStatus.NOT_FOUND);
    }

    master.ProductInfo = (master.ProductInfo || []).filter(
      (product: any) => !ids.includes(product)
    );

    // Deleted IDs 
    if (!master.deletedChildModel) {
      master.deletedChildModel = [];
    }
    
    
    ids.forEach(id => {
      if (!master.deletedChildModel.includes(id)) {
        master.deletedChildModel.push(id);
      }
    });

    
    await master.save();


    for (const productId of ids) {
      const product = await this.productModel.findById(productId);
      if (!product) continue;

      const updateFields: any = {
        isMasterchild: false
      };


      if (product.attributes && Array.isArray(product.attributes)) {

        product.attributes.forEach((attribute, index) => {

          if ((attribute as any).updateByMasterModel === true) {

            updateFields[`attributes.${index}.value`] = '';
            updateFields[`attributes.${index}.updateByMasterModel`] = false;
          }
        });
      }


      await this.productModel.updateOne(
        { _id: productId },
        { $set: updateFields }
      );
    }

    return { message: 'Products removed from master successfully' };
  }
  /* async fetchProductGroupByBrand(
    brand: string,
  ): Promise<any> {

    const topBrands = await this.productModel.aggregate([
      {
        $match: {
          brand: brand,
          $or: [
            { isMasterchild: { $exists: false } },
            { isMasterchild: false }
          ]
        }
      },
      {
        $match: {
          familyName: { $ne: null, $exists: true }
        }
      },
      {
        $group: {
          _id: "$familyName",
          count: { $sum: 1 }
        }
      },
      {
        $sort: {
          count: -1  // descending order
        }
      },
      {
        $limit: 500  // limit to top 10 brands
      },
      {
        $project: {
          label: "$_id",
          count: 1,
          _id: 0
        }
      }
    ]);

    return topBrands;
  } */

  async fetchProductGroupByBrand(
    brand: string,
    search: string = '', // optional search string
  ): Promise<any> {

    const escapeRegex = (str: string) =>
      str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    const matchConditions: any = {
      brand: brand,
      isMasterchild: { $ne: true },
      familyName: { $ne: null, $exists: true },
      deletedAt: null,
    };
    // console.log(search);
    if (search) {
      matchConditions.familyName = {
        ...matchConditions.familyName,
        //$regex: search,
        $regex: '^' + escapeRegex(search), // Escaped version
        $options: 'i', // case-insensitive
      };
    }
    console.log(matchConditions);
    const topFamilies = await this.productModel.aggregate([
      { $match: matchConditions },
      {
        $group: {
          _id: "$familyName",
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 100 },
      {
        $project: {
          label: "$_id",
          count: 1,
          _id: 0,
        },
      },
    ]);

    return topFamilies;
  }




  // async fetchProductByProductGroup(
  //   brand: string,
  //   product_group: string,
  //   offset: number = 0,
  //   limit: number = 10,
  // ): Promise<any> {
  //   const productGroups = await this.productModel.aggregate([
  //     {
  //       $match: {
  //         brand: brand,
  //         familyName: product_group,  // Ensure familyName exists
  //         $or: [
  //           { isMasterchild: { $exists: false } },
  //           { isMasterchild: false }
  //         ]
  //       }
  //     },
  //     {
  //       $sort: {
  //         _id: 1  // sort by productName in ascending order 
  //       }
  //     },
  //     {
  //       $skip: offset  // skip the first 'offset' documents
  //     },
  //     {
  //       $limit: limit  // limit to top 10 brands
  //     },
  //     {
  //       $project: {
  //         productName: 1,
  //         modelNumber: 1,
  //         displayName: 1,
  //         manufacturerPartNumber: 1,
  //         attributes: 1
  //       }
  //     }
  //   ]);

  //   return productGroups;
  // }





  async fetchProductByProductGroup(
    brand: string,
    product_group: string,
    offset: number = 0,
    limit: number = 10,
  ): Promise<any> {

    const result = await this.productModel.aggregate([
      {
        $match: {
          brand: brand,
          familyName: product_group,
          deletedAt: null,
          $or: [
            { isMasterchild: { $exists: false } },
            { isMasterchild: false }
          ]
        }
      },
      {
        $addFields: {
          acAdapterValue: {
            $let: {
              vars: {
                acAdapter: {
                  $arrayElemAt: [
                    {
                      $filter: {
                        input: { $ifNull: ["$attributes", []] },
                        cond: { $eq: ["$$this.attributeName", "AC adapter power"] }
                      }
                    },
                    0
                  ]
                }
              },
              in: { $ifNull: ["$$acAdapter.value", null] }
            }
          }
        }
      },
      {
        $addFields: {
          powerValue: {
            $switch: {
              branches: [
                {
                  case: {
                    $or: [
                      { $eq: ["$acAdapterValue", null] },
                      { $eq: ["$acAdapterValue", ""] },
                      { $eq: ["$acAdapterValue", "-"] },
                      { $eq: [{ $trim: { input: { $toString: "$acAdapterValue" } } }, ""] }
                    ]
                  },
                  then: "0 W"
                }
              ],
              default: {
                $let: {
                  vars: {
                    match: {
                      $regexFind: {
                        input: { $toString: "$acAdapterValue" },
                        regex: "(\\d+(?:\\.\\d+)?)"
                      }
                    }
                  },
                  in: {
                    $cond: {
                      if: { $ne: ["$$match", null] },
                      then: { $concat: [{ $arrayElemAt: ["$$match.captures", 0] }, " W"] },
                      else: "0 W"
                    }
                  }
                }
              }
            }
          }
        }
      },
      {
        $addFields: {
          numericPower: {
            $let: {
              vars: {
                match: {
                  $regexFind: {
                    input: "$powerValue",
                    regex: "(\\d+(?:\\.\\d+)?)"
                  }
                }
              },
              in: {
                $cond: {
                  if: { $ne: ["$$match", null] },
                  then: { $toDouble: { $arrayElemAt: ["$$match.captures", 0] } },
                  else: 0
                }
              }
            }
          }
        }
      },
      {
        $addFields: {
          finalPowerValue: {
            $cond: {
              if: {
                $and: [
                  { $ne: ["$numericPower", 0] },
                  { $lt: ["$numericPower", 5] }
                ]
              },
              then: "0 W",
              else: "$powerValue"
            }
          }
        }
      },
      {
        $addFields: {
          finalNumericPower: {
            $let: {
              vars: {
                match: {
                  $regexFind: {
                    input: "$finalPowerValue",
                    regex: "(\\d+(?:\\.\\d+)?)"
                  }
                }
              },
              in: {
                $cond: {
                  if: { $ne: ["$$match", null] },
                  then: { $toDouble: { $arrayElemAt: ["$$match.captures", 0] } },
                  else: 0
                }
              }
            }
          }
        }
      },
      {
        $match: {
          $or: [
            { finalNumericPower: { $gte: 5 } },
            { finalNumericPower: { $eq: 0 } }
          ]
        }
      },
      {
        $group: {
          _id: "$finalPowerValue",
          count: { $sum: 1 }
        }
      },
      {
        $project: {
          _id: 0,
          value: "$_id",
          count: 1,
          formattedValue: {
            $concat: [product_group, " (", "$_id", ") (", { $toString: "$count" }, ")"]
          }
        }
      }
    ]);

    const uniqueAcAdapterPowerValues = result.map(item => item.formattedValue);

    return {
      uniqueAcAdapterPowerValues: uniqueAcAdapterPowerValues
    };
  }

  async fetchProductByPowerGroupRating(
    brand: string,
    product_group: string[],
    offset: number = 0,
    limit: number = 100,
  ): Promise<any> {
    try {
      const productQueries = product_group.map(productString => {
        // Find ALL power patterns in the string
        const powerMatches = Array.from(productString.matchAll(/\([^)]*(?:W|w|Watt|watt)[^)]*\)/g));

        console.log(powerMatches, "power match")
        
        let familyName = '';
        let powerRating = '';

        if (powerMatches.length === 0) {
          // No power pattern found, use whole string as family name
          familyName = productString.trim();
        } else if (powerMatches.length === 1) {
          // Single power pattern - work as it is (existing logic)
          const familyNameMatch = productString.match(/^(.+?)\s*\([^)]*(?:W|w)[^)]*\)/);
          familyName = familyNameMatch ? familyNameMatch[1].trim() : '';
          
          const powerMatch = productString.match(/\(([^)]*(?:W|w)[^)]*)\)/);
          powerRating = powerMatch ? powerMatch[1].trim() : '';
        } else {
          // Multiple power patterns - remove LAST power pattern for familyName
          const lastPowerMatch = powerMatches[powerMatches.length - 1];
          familyName = productString.substring(0, lastPowerMatch.index).trim();
          
          // Use FIRST power pattern for power rating (or you can use last, depends on requirement)
          powerRating = powerMatches[0][0].match(/\(([^)]*(?:W|w)[^)]*)\)/)?.[1]?.trim() || '';
        }

      let powerVariations = [];
      let isZeroPowerGroup = false;

      if (powerRating) {
        const numericPower = powerRating.match(/(\d+)/);
        if (numericPower) {
          const powerNum = parseInt(numericPower[1]);

          if (powerNum === 0) {
            
            isZeroPowerGroup = true;
          } else {
           
            powerVariations = [
              `${powerNum} W`,
              `${powerNum}W`,
              `${powerNum} w`,
              `${powerNum}w`,
              powerNum.toString()
            ];
          }
        }
      }

      return { familyName, powerVariations, isZeroPowerGroup };
    });

      const matchConditions = productQueries.map(query => {
        const baseCondition = {
          brand: brand,
          familyName: query.familyName,
          deletedAt: null, 
          $or: [
            { isMasterchild: { $exists: false } },
            { isMasterchild: false }
          ]
        };

        // Power attribute conditions
        let powerConditions = [];

      
      if (query.powerVariations.length > 0) {
        
        powerConditions.push({
          attributes: {
            $elemMatch: {
              attributeName: { $regex: /^AC adapter power$/i },
              value: { $in: query.powerVariations }
            }
          }
        });
      }

      
      if (query.isZeroPowerGroup) {
        
        
        powerConditions.push(
          // Products with AC adapter power having blank/null/dash values
          {
            attributes: {
              $elemMatch: {
                attributeName: { $regex: /^AC adapter power$/i },
                $or: [
                  { value: "" },
                  { value: "-" },
                  { value: null },
                  { value: { $exists: false } }
                ]
              }
            }
          },
          // Products without AC adapter power attribute at all
          {
            attributes: {
              $not: {
                $elemMatch: {
                  attributeName: { $regex: /^AC adapter power$/i }
                }
              }
            }
          },
          
          {
            attributes: {
              $elemMatch: {
                attributeName: { $regex: /^AC adapter power$/i },
                value: { 
                  $regex: /^[0-4](\.[0-9]+)?\s*(W|w)?$/i  // Matches 0-4 with optional decimals and W/w
                }
              }
            }
          }
        );
      }

        // Combine base condition with power conditions
        if (powerConditions.length > 0) {
          return {
            $and: [
              baseCondition,
              { $or: powerConditions }
            ]
          };
        } else {
          return baseCondition;
        }
      });

      const productGroups = await this.productModel.aggregate([
        {
          $match: {
            $or: matchConditions
          }
        },
        {
          $sort: { _id: 1 }
        },
        {
          $skip: offset
        },
        {
          $limit: limit
        },
        {
          $project: {
            productName: 1,
            modelNumber: 1,
            displayName: 1,
            manufacturerPartNumber: 1,
            attributes: 1,
            familyName: 1,
            brand: 1
          }
        }
      ]);

      // console.log(productGroups, "product");

      return productGroups;

    } catch (error) {
      console.error("Database query error:", error);
      throw error;
    }
  }


  async syncAttribute(
    id: string,
    updateMasterDto: any,
    req: any,
  ): Promise<{ count: number; updatedMaster: any; syncAttributeStatus: any }> {

    try {
      const foundMaster = await this.masterModel.findOne({
        'masterModel.id': id
      }).exec();

      if (!foundMaster) {
        // console.log(`ID '${id}' not found in masterModel.id field`);
        throw new HttpException(
          `ID '${id}' not found in masterModel.id field`,
          HttpStatus.NOT_FOUND
        );
      }

      let attributesToUpdate = [];

      if (Array.isArray(updateMasterDto)) {
        attributesToUpdate = updateMasterDto.filter(dto =>
          dto && typeof dto === 'object' && dto.attributeName
        );
      } else if (updateMasterDto && typeof updateMasterDto === 'object' && updateMasterDto.attributeName) {
        attributesToUpdate = [updateMasterDto];
      }

      if (attributesToUpdate.length === 0) {
        throw new HttpException(
          'No valid attributes found to update',
          HttpStatus.BAD_REQUEST
        );
      }

      const masterModelObj = foundMaster.masterModel as any;

      if (!masterModelObj.syncAttributeselected || !Array.isArray(masterModelObj.syncAttributeselected)) {
        masterModelObj.syncAttributeselected = [];
      }

      const newAttributeNames = attributesToUpdate.map(attr => attr.attributeName);

      let addedAttributes = [];
      let skippedAttributes = [];

      for (const attributeName of newAttributeNames) {
        if (!masterModelObj.syncAttributeselected.includes(attributeName)) {
          masterModelObj.syncAttributeselected.push(attributeName);
          addedAttributes.push(attributeName);
        } else {
          skippedAttributes.push(attributeName);
          // console.log(`Skipped (duplicate): ${attributeName}`);
        }
      }

      foundMaster.markModified('masterModel.syncAttributeselected');
      await foundMaster.save();

      let updateCount = 0;

      // Create syncAttributeStatus object once
      const syncAttributeStatus = {

        allAttributes: masterModelObj.syncAttributeselected,
        newAttributesAddedThisSession: addedAttributes,

        newAttributesCount: addedAttributes.length,
        skippedAttributesCount: skippedAttributes.length
      };

      if (foundMaster.ProductInfo && Array.isArray(foundMaster.ProductInfo)) {

        const productIds = foundMaster.ProductInfo;

        if (productIds.length === 0) {
          return {
            count: 0,
            updatedMaster: foundMaster,
            syncAttributeStatus
          };
        }

        for (let i = 0; i < productIds.length; i++) {
          const productId = productIds[i];

          try {
            const product = await this.productModel.findById(productId).exec();

            if (!product) {
              // console.log(`Product ${i + 1} with ID ${productId} not found in database`);
              continue;
            }

            if (!product.attributes || !Array.isArray(product.attributes)) {
              // console.log(`No attributes array found for product ${i + 1} (${productId})`);
              // console.log(`Product structure:`, Object.keys(product.toObject()));
              continue;
            }

            let productUpdated = false;

            for (const attrToUpdate of attributesToUpdate) {
              const { attributeName, value, unit } = attrToUpdate;

              const attributeIndex = product.attributes.findIndex(
                (attr: any) => attr.attributeName === attributeName || attr.name === attributeName
              );

              if (attributeIndex !== -1) {
                const oldValue = product.attributes[attributeIndex].value;

                if (oldValue !== null && oldValue !== undefined && oldValue !== '') {
                  // Skip if value already exists
                } else {

                  product.attributes[attributeIndex].value = value;

                  if (unit) {
                    product.attributes[attributeIndex].unit = unit;
                  }

                  (product.attributes[attributeIndex] as any).updateByMasterModel = true;
                  product.markModified(`attributes.${attributeIndex}`);
                  productUpdated = true;
                }
              } else {
                // Add new attribute
                const newAttribute = {
                  attributeName: attributeName,
                  value: value,
                  unit: unit || {},
                  updateByMasterModel: true,
                  _id: new mongoose.Types.ObjectId()
                };

                product.attributes.push(newAttribute);
                product.markModified('attributes');
                productUpdated = true;
              }
            }

            if (productUpdated) {
              const dynamicFlaggedAttrs = product.attributes.filter(attr => (attr as any).updateByMasterModel === true);

              product.attributes.forEach((attr, idx) => {
                const hasFlag = (attr as any).updateByMasterModel === true;
                const flagStatus = hasFlag ? ' HAS FLAG' : ' NO FLAG';
              });

              await product.save();
              updateCount++;
            } else {
              // console.log(`Product ${i + 1}: No attributes were updated`);
              // console.log(`Reason: All attributes either not found or already have values`);
            }

          } catch (error) {
            console.log(`Failed to update Product ${i + 1} (${productId}):`, error.message);
            console.error(error);
          }
        }

      } else {
        // console.log(`No ProductInfo found in master document`);
      }

      return {
        count: updateCount,
        updatedMaster: foundMaster,
        syncAttributeStatus
      };

    } catch (error) {
      console.error('Error in syncAttribute:', error.message);
      console.error(error);
      throw error;
    }
  }
}

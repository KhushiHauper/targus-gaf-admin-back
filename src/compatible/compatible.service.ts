import { Injectable, HttpException, HttpStatus, } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Product, ProductDocument } from 'src/products/products.schema';
import { Model } from 'mongoose';
import { Region, RegionDocument } from 'src/regions/regions.schema';
import { Accessory, AccessoryDocument } from 'src/accessory/accessory.schema';
import * as mongoose from 'mongoose';
import {subcategory, subcategoryDocument} from 'src/subcategories/subcategories.schema';
import { RESOLUTION_WISE_ASPECT_RATIO, USBC_COMMUNICATION_PROTOCOLS, BACKPACKS_THRESHOLDS, SLIPCASE_THRESHOLDS } from './Constants/Compatible.constants';

@Injectable()
export class CompatibleService {
    constructor(
        @InjectModel(Product.name) private productModel: Model<ProductDocument>,
        @InjectModel(Region.name) private regionModel: Model<RegionDocument>,
        @InjectModel(Accessory.name) private accessoryModel: Model<AccessoryDocument>,
        @InjectModel(subcategory.name) private subcategoryModel: Model<subcategoryDocument>,
    ) {}

    async checkProductAccessoryCompatibility(
        productId: string,
        accessoryId: string,
        regionId: string,
    ): Promise<any> {
        
        // Validate required parameters
        if (!productId || !accessoryId || !regionId) {
            throw new HttpException(
            'productId, accessoryId, and regionId are compulsory and cannot be null or undefined',
            HttpStatus.BAD_REQUEST,
            );
        }

        const region = await this.regionModel.findById(regionId).lean();

        const ProductData = await this.productModel
            .findOne({
                _id: new mongoose.Types.ObjectId(productId),
                status: 'active',
                deletedAt: null,
            })
            .populate(['category', 'attributes'])
            .lean();

        if (!ProductData) {
            throw new HttpException('Product not found', HttpStatus.NOT_FOUND);
        }

        // Fetch accessory data
        const accessory:any = await this.accessoryModel
            .findOne({modelNumber: accessoryId, regions:{ $in: [regionId] }})
            .populate('subcategory')
            .populate('regions')
            .lean();

        if (!accessory) {
            throw new HttpException('Accessory not found', HttpStatus.NOT_FOUND);
        }
        // Check if accessory is available in the specified region
        const isAccessoryInRegion = accessory.regions.some(
            (region: any) => region._id.toString() === regionId
        );

        if (!isAccessoryInRegion) {
            return {
            isCompatible: false,
            message: 'Accessory not available in the specified region',
            mappedPercentage: 0
            };
        }

        // Process product attributes (same logic as original function)
        let productAttributes: any = ProductData.attributes;

        // **DIMENSION CONVERSION LOGIC - Product**
        const isUSRegion = region?.regionName === "United States";
        const isProductFromUS = ProductData.regions?.some(
        (regionId) => regionId.toString() === region._id.toString()
        );

        // If product is FROM US, convert dimensions from Inch to MM
        if (isUSRegion) {
        productAttributes = productAttributes.map((attr) => {
            if (['Width', 'Height', 'Depth'].includes(attr.attributeName)) {
            // Check if current unit is Inch
            if (attr.unit?.name === "Millimeter") {
                const valueInMM = parseFloat(attr.value);
                if (!isNaN(valueInMM) && valueInMM > 0) {
                // Convert Inch to Millimeter
                const valueInInch = (valueInMM / 25.4).toFixed(2);
                return {
                    ...attr,
                    value: valueInInch.toString(),
                    unit: {
                    ...attr.unit,
                    name: "Inch"
                    }
                };
                }
            }
            // If already in Millimeter or other unit, keep as is
            }
            return attr;
        });
        }

        const filterAttributes = productAttributes.reduce((acc, attr) => {
            if (attr.attributeName === 'Cable lock slot') {
            acc.cabelLockSlot = attr;
            } else if (attr.attributeName === 'Cable lock slot type (1)' && attr.value !== '') {
            acc.cabelLockSlotType1 = attr;
            } else if (attr.attributeName === 'Cable lock slot type (2)' && attr.value !== '') {
            acc.cabelLockSlotType2 = attr;
            } else if (attr.attributeName === 'ASPECT RATIO') {
            acc.aspectRatio = attr;
            } else if (attr.attributeName === 'Display resolution' && attr.value !== '') {
            acc.displayResolution = attr;
            } else if (attr.attributeName === 'Display diagonal' && attr.value !== '') {
            acc.displayDiagonal = attr;
            }
            return acc;
        }, {});

        let aspectRatioValue = '';
        let isProductUniversal = false;

        if (ProductData.brand != 'Apple') {
            if (!filterAttributes.aspectRatio && filterAttributes.displayResolution) {
                const fetchVal = await filterAttributes.displayResolution.value.match(/\d{3,4}\s*x\s*\d{3,4}/);
                if (fetchVal && fetchVal.length > 0) {
                    aspectRatioValue = RESOLUTION_WISE_ASPECT_RATIO[fetchVal[0]];
                }
            } else if (filterAttributes.aspectRatio && filterAttributes.aspectRatio.value == '' && filterAttributes.displayResolution) {
                const fetchVal = await filterAttributes.displayResolution.value.match(/\d{3,4}\s*x\s*\d{3,4}/);
                if (fetchVal && fetchVal.length > 0) {
                    aspectRatioValue = RESOLUTION_WISE_ASPECT_RATIO[fetchVal[0]];
                }
            }
        }

        if (filterAttributes.cabelLockSlot) {
            let updatedAttributes: any = productAttributes.map((attr: any) => {
            if (attr.attributeName === 'ASPECT RATIO' && attr.value === '' && filterAttributes.displayResolution && aspectRatioValue !== '') {
                return { ...attr, value: aspectRatioValue };
            }

            if (filterAttributes.aspectRatio && filterAttributes.aspectRatio.value == '' && !filterAttributes.displayResolution && filterAttributes.displayDiagonal) {
                return { ...attr, value: "" };
            }
            return attr;
            });

            if (filterAttributes.cabelLockSlot && parseInt(filterAttributes.cabelLockSlot.value) >= 1) {
            isProductUniversal = true;
            }
            updatedAttributes = updatedAttributes.filter((attr: any) => attr.attributeName !== 'Cable lock slot');
            productAttributes = updatedAttributes;
        }

        if (!filterAttributes.aspectRatio && filterAttributes.displayResolution && aspectRatioValue != '') {
            productAttributes.push({
            "attributeName": "ASPECT RATIO",
            "value": aspectRatioValue
            });
        }

        // OEM Matching Logic (same as original)
        let matchOEMProductAccessoryIds = [];
        let unSupportedOEMAccessoryIds = [];

        const anzProductModelNumber = ProductData?.modelNumber.trim();
        const matchKeyword = ProductData?.productName.trim().toLowerCase();
        const modelNumbersArray = anzProductModelNumber.split(/,|\s+/).map(model => model.replace(/xx\/A$/, ''));
        const modelNumbersArrayWithoutBlank = modelNumbersArray.filter(item => item && item.trim() !== "");
        //if (modelNumbersArrayWithoutBlank.length > 0) {
            const matchingOEMAccessories = await this.accessoryModel.aggregate([
                {
                    $facet: {
                        supportedOEMAccessories: [
                            {
                                $match: {
                                    $expr: {
                                        $function: {
                                            body: function (attributes, modelNumbers, matchKeyword, productId) {
                                            const supportedAttr = attributes.find(attr => attr.attributeName === 'Supported OEM Products');
                                            const oemKeywordAttr = attributes.find(attr => attr.attributeName === 'oemKeyword')
                                            
                                            // master model OEM Support
                                            if (supportedAttr && supportedAttr.value) {
                                                const supportedValues = supportedAttr.value.split(',').map(v => v.trim());
                                                const productIdMatch = supportedValues.includes(productId);

                                                if (productIdMatch) {
                                                    return true; // Direct productId match found, return immediately
                                                }
                                            }

                                            
                                            //  If both attributes exist, both must match
                                            if (supportedAttr && oemKeywordAttr) {
                                                if (!supportedAttr.value) return false;
                                                const supportedValues = supportedAttr.value.split(',').map(v => v.trim());
                                                const oemKeywordValue = oemKeywordAttr.value.split(',').map(v => v.trim().toLowerCase());
                                                const modelMatch = modelNumbers.some(modelNum =>
                                                supportedValues.some(sv => modelNum.includes(sv))
                                                );
                                                const keywordMatch = oemKeywordValue.some(keyword => matchKeyword.includes(keyword));
                                                return modelMatch && keywordMatch;
                                            }
                                            // If only Supported OEM Products exists
                                            if (supportedAttr && supportedAttr.value) {
                                                const supportedValues = supportedAttr.value.split(',').map(v => v.trim());
                                                return modelNumbers.some(modelNum =>
                                                supportedValues.some(sv => modelNum.includes(sv))
                                                );
                                            }
                                            // If only oemKeyword exists
                                            if (oemKeywordAttr && oemKeywordAttr.value) {
                                                const oemKeywords = oemKeywordAttr.value.split(',').map(v => v.trim().toLowerCase());
                                                return oemKeywords.some(keyword => matchKeyword.includes(keyword));
                                            }
                                            return false;
                                            },
                                            args: ["$attributes", modelNumbersArrayWithoutBlank, matchKeyword, productId],
                                            lang: "js"
                                        }
                                    }
                                },
                            },
                            { $project: { _id: 1 } }
                        ],
                        unsupportedOEMAccessories: [
                            {
                                $match: {
                                    $expr: {
                                        $function: {
                                            body: function(attributes, modelNumbers) {
                                            const unsupportedAttr = attributes.find(attr => attr.attributeName === 'Unsupported OEM Products');
                                            if (!unsupportedAttr || !unsupportedAttr.value) return false;
                                            const unsupportedValues = unsupportedAttr.value.split(',').map(v => v.trim());
                                            return modelNumbers.some(modelNum =>
                                                unsupportedValues.some(uv => modelNum.includes(uv))
                                            );
                                            },
                                            args: ["$attributes", modelNumbersArrayWithoutBlank],
                                            lang: "js"
                                        }
                                    }
                                }
                            },
                            { $project: { _id: 1 } }
                        ]
                    }
                }
            ]);
            matchOEMProductAccessoryIds = matchingOEMAccessories[0].supportedOEMAccessories.map(acc => acc._id);
            unSupportedOEMAccessoryIds = matchingOEMAccessories[0].unsupportedOEMAccessories.map(acc => acc._id);
        //}
        
        const isOEMMatched = matchOEMProductAccessoryIds.some(id => id.equals(accessory._id));
        const isOEMUnsupported = unSupportedOEMAccessoryIds.some(id => id.equals(accessory._id));
       /*  // Check if accessory subcategory matches product's subcategories
        const isSubcategoryMatch = ProductData.category.subcategory.includes(accessory?.subcategory?._id);

        if (!isSubcategoryMatch) {
            return {
            isCompatible: false,
            message: 'Accessory subcategory does not match product subcategories',
            mappedPercentage: 0
            };
        } */

        // Get product compatibility from subcategory
        const productSubcategory:any = await this.subcategoryModel.findById(ProductData.subcategory);
        const productCompatibility = productSubcategory?.compatibility || [];
        let isAccessoryResultRemoved = false;

        // Get accessory compatibility
        const accessoryCompatibility = accessory.subcategory.compatibility || [];

        // Find common compatibility attributes
        const commonCompatibility: string[] = accessoryCompatibility.filter(attr => 
            productCompatibility.includes(attr)
        );

        // Check universal flags
        const isAccessoryUniversal = accessory.attributes.some(attr => 
            attr.attributeName === "Universal" && attr.value === "Yes"
        );

        // Calculate attribute matching
        let matchedAttributes = [];
        let unmatchedAttributes = [];
        let mappingCalculation = true;

        const filteredAttributes = productAttributes.filter((attr) =>
            commonCompatibility.includes(attr.attributeName),
        );

        const laptopVoltage = [
            { brand: 'Acer', tipSize: '5.5', voltage: 19.0 },
            { brand: 'ASUS', tipSize: '5.5', voltage: 19.0 },
            { brand: 'ASUS', tipSize: '6.0', voltage: 19.5 },
            { brand: 'Compaq', tipSize: '4.75', voltage: 18.5 },
            { brand: 'Compaq', tipSize: '5.5', voltage: 18.5 },
            { brand: 'Compaq', tipSize: '7.4', voltage: 18.5 },
            { brand: 'Dell', tipSize: '4.5', voltage: 19.5 },
            { brand: 'Dell', tipSize: '7.4', voltage: 19.5 },
            { brand: 'Gateway', tipSize: '5.5', voltage: 19.0 },
            { brand: 'HP', tipSize: '4.5', voltage: 19.5 },
            { brand: 'HP', tipSize: '4.75', voltage: 19.0 },
            { brand: 'HP', tipSize: '7.4', voltage: 19.5 },
            { brand: 'HP', tipSize: '6.7', voltage: 19.5 },
            { brand: 'IBM', tipSize: '7.9', voltage: 20.0 },
            { brand: 'Lenovo', tipSize: '4', voltage: 20.0 },
            { brand: 'Lenovo', tipSize: '7.9', voltage: 20.0 },
            { brand: 'Lenovo', tipSize: '10.9', voltage: 20.0 },
            { brand: 'LG', tipSize: '3', voltage: 19.0 },
            { brand: 'MSI', tipSize: '5.5', voltage: 19.5 },
            { brand: 'Samsung', tipSize: '3.0', voltage: 19.0 },
            { brand: 'Samsung', tipSize: '2.5', voltage: 12.0 },
            { brand: 'Sony', tipSize: '4.8', voltage: 10.5 },
            { brand: 'Toshiba', tipSize: '4.0', voltage: 19.0 },
            { brand: 'Toshiba', tipSize: '5.5', voltage: 19.0 },
            { brand: 'Toshiba', tipSize: '6.5', voltage: 15.0 },
            { brand: 'Targus', tipSize: 'Din ?', voltage: 19.5 },
            { brand: 'Targus', tipSize: 'Din ?', voltage: 20.0 },
            ];

            const laptopTip = [
            { plugSize: '5.5', brand: ['Acer', 'Gateway', 'LG', 'MSI'], tip: '3A' },
            {
                plugSize: '5.5',
                brand: ['Toshiba', 'HP', 'Asus', 'Lenovo', 'DELL', 'Fujitsu'],
                tip: '3P',
            },
            { plugSize: '7.9', brand: ['Lenovo', 'IBM'], tip: '3R' },
            { plugSize: '6.5', brand: ['Sony'], tip: '3N' },
            { plugSize: '5.5', brand: ['Samsung'], tip: '3G' },
            { plugSize: '3', brand: ['ACER', 'ASUS', 'Samsung'], tip: '3L' },
            { plugSize: '4', brand: ['ASUS'], tip: '3Z' },
            { plugSize: '4.5', brand: ['Dell'], tip: '3H' },
            { plugSize: '4.5', brand: ['HP'], tip: '3H1' },
            { plugSize: '4', brand: ['Toshiba', 'Lenovo', 'IBM'], tip: '3I2' },
            { plugSize: '2.5', brand: ['Sony'], tip: '3K' },
            { plugSize: '3.5', brand: ['ASUS'], tip: '3J' },
            { plugSize: '7.4', brand: ['HP', 'Dell'], tip: '3W' },
            {
                plugSize: '4.75',
                brand: ['HP', 'Acer', 'ASUS', 'Compaq'],
                tip: '3O',
            },
            { plugSize: '6.7', brand: ['HP', 'Acer', 'ASUS', 'Compaq'], tip: '3O' },
            { plugSize: '10.9', brand: ['Lenovo/IBM'], tip: '3X6' },
            { plugSize: '10.9', brand: ['Lenovo/IBM'], tip: '3X9' },
            { plugSize: '4.5', brand: ['HP'], tip: '3H2' },
            { plugSize: '4.75', brand: ['ASUS', 'HP', 'ACER'], tip: '3I' },
            { plugSize: '7.4', brand: ['Dell'], tip: '3H' },
            { plugSize: '7.4', brand: ['HP/Compaq'], tip: '3W' },
            { plugSize: '4.75', brand: ['ACER', 'ASUS', 'HP'], tip: '3H1' },
            { plugSize: '4', brand: ['Toshiba', 'Lenovo/IBM'], tip: '3I2' },
            { plugSize: 'n/a', brand: ['Sony'], tip: '3K' },
            { plugSize: '6.5', brand: ['Toshiba'], tip: '3N' },
            { plugSize: '5.5', brand: ['Toshiba'], tip: '3G' },
            { plugSize: '6', brand: ['Sony'], tip: '3N' },
        ];

        // Apply the same specialized logic for different subcategories
        let usbcCommunicationAndVideoCompatible = false;
        let usbaCommunicationAndVideoCompatible = false;
        let usbcPowerCompatible = false;
        let legacyPowerCompatible = false;
        let compatibilityNotesArray = {
            usbcPowerCompatible:[],
            legacyPowerCompatible:[],
            usbcCommunicationAndVideoCompatible:[],
            usbaCommunicationAndVideoCompatible:[],
            chargerCompatible:[],
            privacyScreenCompatible:[],
            securityLockCompatible:[],
            laptopCaseCompatible:[],
            oemCompatibility:[]
        };
        
        // Utility function to fetch attribute value
        const getAttributeValue = (attributes, attributeName) => {
            return attributes.find(
            (attr) =>
                attr.attributeName.toLowerCase() === attributeName.toLowerCase(),
            )?.value;
        };

        if (accessory.subcategory.subcategoryName === 'charger' || accessory.subcategory.subcategoryName === 'docking station' || accessory.subcategory.subcategoryName === 'usb-hub') {
            const attributes = ProductData.attributes;

            // Get product attributes
            const chargingPortType = getAttributeValue(attributes, 'charging port type');
            const acInputVoltage = getAttributeValue(attributes,'ac input voltage');
            const usbCVoltage = getAttributeValue(attributes, 'USB-C Voltage');
            const legacyPowerTip = getAttributeValue(attributes, 'legacy power tip');
            const legacyTipSize = getAttributeValue(attributes, 'legacy ac adapter tip size');
            const productAcAdapterPower = getAttributeValue( attributes, 'ac adapter power');
            const productUsbcPD = getAttributeValue(attributes, 'usb-c pd');
            const productChargingProtocols = getAttributeValue(attributes, 'Charging Protocols');

            // Get accessory attributes
            const accessoryChargingPortType = getAttributeValue(accessory.attributes, 'charging port type');
            const accessoryAcAdapterPower = getAttributeValue(accessory.attributes, 'ac adapter power');
            const accessoryVoltage = getAttributeValue(accessory.attributes, 'ac input voltage');
            const accessoryUsbCVoltage = getAttributeValue(accessory.attributes, 'USB-C Voltage');
            const accessoryLegacyPowerTip = getAttributeValue(accessory.attributes, 'legacy power tip');
            const accessoryLegacyVoltageOutput = getAttributeValue(accessory.attributes, 'legacy voltage output');
            const accessoryLegacyPowerOutput = getAttributeValue(accessory.attributes, 'legacy power output');  

            const accessoryUsbCpdVoltageOutput = getAttributeValue(accessory.attributes, 'USB-C PD Voltage Output');
            const accessoryUsbCPowerOutput = getAttributeValue(accessory.attributes, 'USB-C Power Output');
            const accessoryMinimumUSBCPowerSupport = getAttributeValue(accessory.attributes, 'Minimum USB-C Power Support');
            const accessoryPowerDeliveryProtocolsSupported = getAttributeValue(accessory.attributes, 'Power Delivery Protocols Supported');
            const accessoryOtherPowerTips = getAttributeValue(accessory.attributes, 'Other Power Tips');


            // Split charging port types into arrays
            const productPortTypes = chargingPortType? chargingPortType.split(',').map((type) => type.trim().toLowerCase()): [];
            const accessoryPortType = accessoryChargingPortType? accessoryChargingPortType.toLowerCase(): '';
            accessory.dockCompatible = [];

            //Added matching charger new logic 28 Feb 2025 https://app.asana.com/0/1209299873593360/1209512432781502
            const isUsbCVoltageCompatible = () => {
                if (!usbCVoltage || !accessoryUsbCVoltage) return false;
                const accessoryUsbCVoltageArray = accessoryUsbCVoltage
                .split(',')
                .map(parseFloat);
                const productUsbCVoltageNum = parseFloat(usbCVoltage);
                return accessoryUsbCVoltageArray.includes(productUsbCVoltageNum);
            };

            let updatedAcInputVoltage = acInputVoltage;
            let updatedLegacyPowerTip = legacyPowerTip
                ? legacyPowerTip
                ?.replace(/usb-c/gi, '') // Remove "USB-C"
                ?.replace(/(^,)|(,$)/g, '') // Remove leading or trailing commas
                ?.replace(/,,+/g, ',') // Replace multiple commas with a single comma
                ?.trim() // Trim whitespace
                : null;
            
            const isLegacyPowerTipCompatible = () => {
                if (!updatedLegacyPowerTip || !accessoryLegacyPowerTip) return false;
                const accessoryTipList = accessoryLegacyPowerTip.toLowerCase().split(',').map(item => item?.trim())
                
                let updatedLegacyPowerTipArr = updatedLegacyPowerTip?.toLowerCase().split(',').map(item => item?.trim());
                return updatedLegacyPowerTipArr.some(tip => accessoryTipList.includes(tip));
            };

            const isOtherPowerTipCompatible = () => {
                if (!updatedLegacyPowerTip || !accessoryOtherPowerTips) return false;
                const accessoryOtherTipList = accessoryOtherPowerTips.toLowerCase().split(',').map(item => item?.trim())
                
                let updatedLegacyPowerTipArrForOther = updatedLegacyPowerTip?.toLowerCase().split(',').map(item => item?.trim());
                return updatedLegacyPowerTipArrForOther.some(tip =>accessoryOtherTipList.includes(tip));
            };

            const isVoltageCompatible = () => {
                if (!updatedAcInputVoltage || !accessoryVoltage) return false;
                const accessoryVotageArray = accessoryVoltage.split(',').map(parseFloat);
                const productVoltageNum = parseFloat(updatedAcInputVoltage);
                return accessoryVotageArray.includes(productVoltageNum);
            };

            if (!updatedAcInputVoltage && legacyTipSize) {
                const voltageInfo = laptopVoltage.find((entry) =>entry.brand.toLowerCase() ===ProductData.brand.toLowerCase() &&entry.tipSize === legacyTipSize);

                if (voltageInfo) {
                    updatedAcInputVoltage = `${voltageInfo.voltage}`;
                }
            }

            if (!updatedLegacyPowerTip && legacyTipSize) {

                const tipInfo = laptopTip.find(
                (entry) =>
                    entry.plugSize === legacyTipSize &&
                    entry.brand.some(
                    (b) => b.toLowerCase() === ProductData.brand.toLowerCase(),
                    ),
                );
                if (tipInfo) {
                    updatedLegacyPowerTip = tipInfo.tip;
                }
            }
            
            if(accessory.subcategory.subcategoryName === 'charger'){
                if (productAcAdapterPower && accessoryAcAdapterPower && parseInt(productAcAdapterPower) <= parseInt(accessoryAcAdapterPower)) {
                    compatibilityNotesArray.chargerCompatible.push({message: 'Product Ac Adapter Power less than or equal Accessory Ac Adapter Power', status: true});
                    if (((productPortTypes?.length >= 0 && productPortTypes?.includes('usb-c')) || productUsbcPD && productUsbcPD == 'Yes') && accessoryPortType.includes('usb-c')) {
                        compatibilityNotesArray.chargerCompatible.push({message: 'Product has USB-C Charging Port Type and Accessory has USB-C Charging Port Type', status: true});
                        if (!usbCVoltage) {
                            compatibilityNotesArray.chargerCompatible.push({message: 'Product USB-C Voltage is not defined, skipping USB-C voltage compatibility check', status: true});
                            mappingCalculation = false;
                        } else {
                            if (isUsbCVoltageCompatible()) {
                                compatibilityNotesArray.chargerCompatible.push({message: 'Product USB-C Voltage include in Accessory USB-C Voltage', status: true});
                                mappingCalculation = false;
                            }else{
                                compatibilityNotesArray.chargerCompatible.push({message: 'Product USB-C Voltage NOT compatible with Accessory USB-C Voltage', status: false});
                            }
                        }
                        if (accessoryPortType.includes('usb-c')) {
                            accessory.showTip = true;
                            accessory.powerTip = 'USB-C - included';
                        }
                    } else {
                        if (!accessoryPortType.includes('usb-c')) {
                            compatibilityNotesArray.chargerCompatible.push({message: 'Accessory does not have USB-C Charging Port Type, skipping USB-C compatibility check', status: true});
                            if (isLegacyPowerTipCompatible()) {
                                compatibilityNotesArray.chargerCompatible.push({message: 'Product Legacy Power Tip include in Accessory Legacy Power Tip', status: true});
                                if(updatedAcInputVoltage && updatedAcInputVoltage !== ''){
                                    compatibilityNotesArray.chargerCompatible.push({message: 'Product Ac Input Voltage is defined', status: true});
                                    if (isVoltageCompatible()) {
                                        compatibilityNotesArray.chargerCompatible.push({message: 'Product Ac Input Voltage include in Accessory Ac Input Voltage', status: true});
                                        mappingCalculation = false;
                                    }else{
                                        compatibilityNotesArray.chargerCompatible.push({message: 'Product Ac Input Voltage NOT compatible with Accessory Ac Input Voltage', status: false});
                                    }
                                }else{
                                    mappingCalculation = false;
                                }
                            }else{
                                compatibilityNotesArray.chargerCompatible.push({message: 'Product Legacy Power Tip NOT compatible with Accessory Legacy Power Tip', status: false});
                            }

                            if (!mappingCalculation) {

                                if (updatedLegacyPowerTip) {
                                accessory.showTip = true;
                                accessory.powerTip = isLegacyPowerTipCompatible()
                                    ? `${updatedLegacyPowerTip} - included`
                                    : `${updatedLegacyPowerTip} - Not included`;
                                }
                            }
                        }else{
                            compatibilityNotesArray.chargerCompatible.push({message: 'Accessory has USB-C Charging Port Type, skipping Legacy Power Tip compatibility check', status: true});
                        }
                    }
                }else{
                    compatibilityNotesArray.chargerCompatible.push({message: 'Product Ac Adapter Power NOT compatible with Accessory Ac Adapter Power', status: false});
                }
            }
            
            //Logic for Docking Station and USB-Hub
            if( accessory.subcategory.subcategoryName === 'docking station' || accessory.subcategory.subcategoryName === 'usb-hub'){

                const isDockingVoltageCompatible = () => {
                    if (!updatedAcInputVoltage || !accessoryLegacyVoltageOutput) return false;
                    const accessoryLegacyVoltageOutputArr = accessoryLegacyVoltageOutput.split(',').map(parseFloat);
                    const productVoltageNum = parseFloat(updatedAcInputVoltage);
                    return accessoryLegacyVoltageOutputArr.includes(productVoltageNum);
                };

                const productChargingProtocolsArr = productChargingProtocols? productChargingProtocols.split(',').map(item => item.trim()): [];
                const accessoryPowerDeliveryProtocolsSupportedArr = accessoryPowerDeliveryProtocolsSupported? accessoryPowerDeliveryProtocolsSupported.split(',').map(item => item.trim()): []
                const isChargingProtocolCompatible = productChargingProtocolsArr.some(cprotocol =>
                    accessoryPowerDeliveryProtocolsSupportedArr.includes(cprotocol)
                );

                const accessoryUsbCpdVoltageOutputArr = accessoryUsbCpdVoltageOutput? accessoryUsbCpdVoltageOutput.split(',').map(item => item.trim()): [];
                const isUsbCVoltageCompatibleForDocking = accessoryUsbCpdVoltageOutputArr.includes(usbCVoltage);

                //logic for Legacy Power Validation
                if (productPortTypes?.length >= 0 && (productPortTypes?.includes('barrel') || productPortTypes?.includes('tip'))) {
                    compatibilityNotesArray.legacyPowerCompatible.push({message: 'Product has Barrel/Tip Charging Port Type', status: true});
                    if(isDockingVoltageCompatible()){
                        compatibilityNotesArray.legacyPowerCompatible.push({message: 'Product Ac Input Voltage include in Accessory Legacy Voltage Output', status: true});
                        if (productAcAdapterPower && accessoryLegacyPowerOutput && parseInt(productAcAdapterPower) <= parseInt(accessoryLegacyPowerOutput)) {
                            compatibilityNotesArray.legacyPowerCompatible.push({message: 'Product Ac Adapter Power less than or equal Accessory Legacy Power Output', status: true});
                            if (isLegacyPowerTipCompatible()) {
                                compatibilityNotesArray.legacyPowerCompatible.push({message: 'Product Legacy Power Tip include in Accessory Legacy Power Tip', status: true});
                                mappingCalculation = false;
                                legacyPowerCompatible = true;
                                accessory.dockCompatible.push('Legacy Power Compatible');
                            }else if(isOtherPowerTipCompatible()){
                                compatibilityNotesArray.legacyPowerCompatible.push({message: 'Product Legacy Power Tip include in Accessory Other Power Tip', status: true});
                                mappingCalculation = false;
                                legacyPowerCompatible = true;
                                accessory.dockCompatible.push('Legacy Power Compatible');
                            } else {
                                // Track incompatible condition
                                compatibilityNotesArray.legacyPowerCompatible.push({
                                    message: 'Product Legacy Power Tip NOT compatible with Accessory Legacy or Other Power Tips',
                                    status: false
                                });
                            }
                        } else {
                            // Track incompatible condition
                            compatibilityNotesArray.legacyPowerCompatible.push({
                                message: 'Product Legacy Power Tip NOT compatible with Accessory Legacy or Other Power Tips',
                                status: false
                            });
                        }
                    }else if(!updatedAcInputVoltage){
                        compatibilityNotesArray.legacyPowerCompatible.push({message: 'Product Ac Input Voltage is not defined, skipping voltage compatibility check', status: true});
                        if (productAcAdapterPower && accessoryLegacyPowerOutput && parseInt(productAcAdapterPower) <= parseInt(accessoryLegacyPowerOutput)) {
                            compatibilityNotesArray.legacyPowerCompatible.push({message: 'Product Ac Adapter Power less than or equal Accessory Legacy Power Output', status: true});
                            if (isLegacyPowerTipCompatible()) {
                                compatibilityNotesArray.legacyPowerCompatible.push({message: 'Product Legacy Power Tip include in Accessory Legacy Power Tip', status: true});
                                mappingCalculation = false;
                                legacyPowerCompatible = true;
                                accessory.dockCompatible.push('Legacy Power Compatible');
                            }else if(isOtherPowerTipCompatible()){
                                compatibilityNotesArray.legacyPowerCompatible.push({message: 'Product Legacy Power Tip include in Accessory Other Power Tip', status: true});
                                mappingCalculation = false;
                                legacyPowerCompatible = true;
                                accessory.dockCompatible.push('Legacy Power Compatible');
                            }else {
                                compatibilityNotesArray.legacyPowerCompatible.push({
                                    message: 'Product Legacy Power Tip NOT compatible with Accessory Legacy or Other Power Tips',
                                    status: false
                                });
                            }
                        }else {
                            compatibilityNotesArray.legacyPowerCompatible.push({
                                message: 'Product Ac Adapter Power NOT compatible with Accessory Legacy Power Output',
                                status: false
                            });
                        }
                    }else {
                        compatibilityNotesArray.legacyPowerCompatible.push({
                            message: 'Product Ac Input Voltage NOT compatible with Accessory Legacy Voltage Output',
                            status: false
                        });
                    }
                
                }else{
                    compatibilityNotesArray.legacyPowerCompatible.push({message: 'Product does not have Barrel/Tip Charging Port Type', status: false});
                }
                
                //Logic for USB-C Power Compatibility
                if(productPortTypes?.length >= 0 && productPortTypes?.includes('usb-c')){
                    compatibilityNotesArray.usbcPowerCompatible.push({message: 'Product has USB-C Charging Port Type', status: true});
                    if(productAcAdapterPower){
                        compatibilityNotesArray.usbcPowerCompatible.push({message: 'Product Ac Adapter Power is defined', status: true});
                        if(usbCVoltage && usbCVoltage !== ''){
                            compatibilityNotesArray.usbcPowerCompatible.push({message: 'Product USB-C Voltage is defined', status: true});
                            if(isUsbCVoltageCompatibleForDocking)
                            {
                                accessoryUsbCpdVoltageOutputArr.includes(usbCVoltage);
                                compatibilityNotesArray.usbcPowerCompatible.push({message: 'Accessory USB-C Voltage Output include Product USB-C Voltage', status: true});
                                if(productChargingProtocols){
                                    compatibilityNotesArray.usbcPowerCompatible.push({message: 'Product Charging Protocols is defined', status: true});
                                    if(isChargingProtocolCompatible && parseInt(accessoryMinimumUSBCPowerSupport) >=  parseInt(productAcAdapterPower) ){
                                        compatibilityNotesArray.usbcPowerCompatible.push({message: 'Accessory Minimum USB-C Power Support greater than or equal to Product Ac Adapter Power', status: true});
                                        mappingCalculation = false;
                                        usbcPowerCompatible = true;
                                        accessory.dockCompatible.push('USB-C Power Compatible');
                                    }else {
                                        if (!isChargingProtocolCompatible) {
                                            compatibilityNotesArray.usbcPowerCompatible.push({
                                                message: 'Product and Accessory Charging Protocols are NOT compatible',
                                                status: false
                                            });
                                        } else {
                                            compatibilityNotesArray.usbcPowerCompatible.push({
                                                message: 'Accessory Minimum USB-C Power Support is LESS than Product Ac Adapter Power',
                                                status: false
                                            });
                                        }
                                    }
                                }else{
                                    compatibilityNotesArray.usbcPowerCompatible.push({message: 'Product charging protocols is not defined, skipping charging protocol compatibility check', status: true});
                                    if(accessoryMinimumUSBCPowerSupport && parseInt(accessoryMinimumUSBCPowerSupport) <= parseInt(productAcAdapterPower)){
                                        compatibilityNotesArray.usbcPowerCompatible.push({message: 'Accessory Minimum USB-C Power Support less than or equal to Product Ac Adapter Power', status: true});
                                        mappingCalculation = false;
                                        usbcPowerCompatible = true;
                                        accessory.dockCompatible.push('USB-C Power Compatible');
                                    }else {
                                        compatibilityNotesArray.usbcPowerCompatible.push({
                                            message: 'Accessory Minimum USB-C Power Support is GREATER than Product Ac Adapter Power',
                                            status: false
                                        });
                                    }
                                }
                            }else {
                                compatibilityNotesArray.usbcPowerCompatible.push({
                                    message: 'Accessory USB-C Voltage Output does NOT include Product USB-C Voltage',
                                    status: false
                                });
                            }
                        }
                        else if(productChargingProtocols && isChargingProtocolCompatible){
                            compatibilityNotesArray.usbcPowerCompatible.push({message: 'Product USB-C voltage is not defined, skipping USB-C voltage compatibility check', status: true});
                            if(accessoryMinimumUSBCPowerSupport && parseInt(accessoryMinimumUSBCPowerSupport) <= parseInt(productAcAdapterPower)){
                                compatibilityNotesArray.usbcPowerCompatible.push({message: 'Accessory Minimum USB-C Power Support less than or equal to Product Ac Adapter Power', status: true});
                                mappingCalculation = false;
                                usbcPowerCompatible = true;
                                accessory.dockCompatible.push('USB-C Power Compatible');
                            }else {
                                compatibilityNotesArray.usbcPowerCompatible.push({
                                    message: 'Accessory Minimum USB-C Power Support NOT defined or is GREATER than Product Ac Adapter Power',
                                    status: false
                                });
                            }
                        }else if(accessoryMinimumUSBCPowerSupport){
                            compatibilityNotesArray.usbcPowerCompatible.push({message: 'ProductUSB-C voltage and charging protocols are not defined, skipping USB-C voltage and charging protocol compatibility check', status: true});
                            if(parseInt(accessoryMinimumUSBCPowerSupport) <= parseInt(productAcAdapterPower)){
                                compatibilityNotesArray.usbcPowerCompatible.push({message: 'Accessory Minimum USB-C Power Support less than or equal to Product Ac Adapter Power', status: true});
                                mappingCalculation = false;
                                usbcPowerCompatible = true;
                                accessory.dockCompatible.push('USB-C Power Compatible');
                            }else{
                                compatibilityNotesArray.usbcPowerCompatible.push({
                                    message: 'Accessory Minimum USB-C Power Support is GREATER than Product Ac Adapter Power',
                                    status: false
                                });
                            }
                        }else if(productAcAdapterPower && accessoryUsbCPowerOutput && parseInt(productAcAdapterPower) <= parseInt(accessoryUsbCPowerOutput)){
                            compatibilityNotesArray.usbcPowerCompatible.push({message: 'Product Ac Adapter Power less than or equal to Accessory USB-C Power Output', status: true});
                            mappingCalculation = false;
                            usbcPowerCompatible = true;
                            accessory.dockCompatible.push('USB-C Power Compatible');
                        }else{
                            compatibilityNotesArray.usbcPowerCompatible.push({
                                message: 'Product Ac Adapter Power NOT compatible with Accessory USB-C Power Output',
                                status: false
                            });
                        }
                    }else{
                        compatibilityNotesArray.usbcPowerCompatible.push({message: 'Product Ac Adapter Power is not defined, skipping power compatibility check', status: false});
                    }
                }else{
                    compatibilityNotesArray.usbcPowerCompatible.push({message: 'Product does not have USB-C Charging Port Type', status: false});
                }


                //USB Communication and Video logic for docking station and usb-hub
                const productUsbcCommunicationProtocol = getAttributeValue(attributes, 'USB-C Upstream Communication Protocols');
                const productUsbaCommunicationProtocol = getAttributeValue(attributes, 'USB-A Upstream Communication Protocols');

                if(productUsbcCommunicationProtocol && productUsbcCommunicationProtocol !== ''){
                    compatibilityNotesArray.usbcCommunicationAndVideoCompatible.push({message: 'Product has USB-C Upstream Communication Protocols defined', status: true});
                    const usbcSupported = USBC_COMMUNICATION_PROTOCOLS[productUsbcCommunicationProtocol] || [];
                    if(usbcSupported.length > 0){
                        compatibilityNotesArray.usbcCommunicationAndVideoCompatible.push({message: `Product USB-C Upstream Communication Protocols: ${productUsbcCommunicationProtocol} and Accessory USB-C Upstream Communication Protocols: ${getAttributeValue(accessory.attributes, 'USB-C Upstream Communication Protocols')}`, status: true});
                        const usbcUpsteamProtocol = getAttributeValue(accessory.attributes, 'USB-C Upstream Communication Protocols');
                        const usbcUpsteamProtocolArr = usbcUpsteamProtocol? usbcUpsteamProtocol.split(',').map(item => item.trim()) : [];

                        const isUsbcCompatible = usbcSupported.some(protocol => usbcUpsteamProtocolArr.includes(protocol));

                        if (isUsbcCompatible) {
                            compatibilityNotesArray.usbcCommunicationAndVideoCompatible.push({message: 'Product and Accessory USB-C Upstream Communication Protocols are compatible', status: true});
                            mappingCalculation = false;
                            usbcCommunicationAndVideoCompatible = true;
                            accessory.dockCompatible.push('USB-C Communication/Video Compatible');
                        }else{
                            compatibilityNotesArray.usbcCommunicationAndVideoCompatible.push({message: 'Product and Accessory USB-C Upstream Communication Protocols are NOT compatible', status: false});
                        }
                    }else{
                        compatibilityNotesArray.usbcCommunicationAndVideoCompatible.push({message: 'Product USB-C Upstream Communication Protocols are not recognized, skipping USB-C communication protocol compatibility check', status: false});
                    }

                }else{
                    compatibilityNotesArray.usbaCommunicationAndVideoCompatible.push({message: 'Product does not have USB-C Upstream Communication Protocols defined, skipping communication protocol compatibility check', status: false});
                }
                
                if(productUsbaCommunicationProtocol && productUsbaCommunicationProtocol !== ''){
                    compatibilityNotesArray.usbaCommunicationAndVideoCompatible.push({message: 'Product has USB-A Upstream Communication Protocols defined', status: true});
                    const productUsbTypeAPortqty = getAttributeValue(attributes, 'USB 2.0 Type-A Ports Quantity');
                    const productUsb20Portqty = getAttributeValue(attributes, 'USB 2.0 ports quantity');
                    const usbaUpsteamProtocol = getAttributeValue(accessory.attributes, 'USB-A Upstream Communication Protocols');
                    const numberOfUsbaports = getAttributeValue(attributes, 'Number of USB-A Ports');
                    const usb32Gen2TypeaPortQuantity = getAttributeValue(attributes, 'USB 3.2 GEN 2 (3.1 GEN 2) TYPE-A PORTS QUANTITY');
                    const usb32Gen1TypeaPortQuantity = getAttributeValue(attributes, 'USB 3.2 Gen 1 (3.1 Gen 1) Type-A ports quantity');
                    
                    if (
                        (
                        (productUsbTypeAPortqty && parseInt(productUsbTypeAPortqty) > 0) ||
                        (productUsb20Portqty && parseInt(productUsb20Portqty) > 0)
                        ) &&
                        (usbaUpsteamProtocol &&
                        usbaUpsteamProtocol !== '' &&
                        ['USB 2.0', 'USB2', 'USB 2'].some(v => usbaUpsteamProtocol.includes(v)))
                    ) {
                        compatibilityNotesArray.usbaCommunicationAndVideoCompatible.push({message: `Product USB-A Upstream Communication Protocols: ${productUsbaCommunicationProtocol} and Accessory USB-A Upstream Communication Protocols: ${getAttributeValue(accessory.attributes, 'USB-A Upstream Communication Protocols')}`, status: true});
                        mappingCalculation = false;
                        usbaCommunicationAndVideoCompatible = true;
                        accessory.dockCompatible.push('USB-A Communication/Video Compatible');
                    
                    }else if (
                        ((numberOfUsbaports && parseInt(numberOfUsbaports) > 0) ||
                        (usb32Gen2TypeaPortQuantity && parseInt(usb32Gen2TypeaPortQuantity) > 0) ||
                        (usb32Gen1TypeaPortQuantity && parseInt(usb32Gen1TypeaPortQuantity) > 0)) &&
                        (
                        usbaUpsteamProtocol &&
                        usbaUpsteamProtocol !== '' &&
                        ['USB 3', 'USB 3.0', 'USB3'].some(v => usbaUpsteamProtocol.includes(v))
                        )
                    ) {
                        compatibilityNotesArray.usbaCommunicationAndVideoCompatible.push({message: `Product USB-A Upstream Communication Protocols: ${productUsbaCommunicationProtocol} and Accessory USB-A Upstream Communication Protocols: ${getAttributeValue(accessory.attributes, 'USB-A Upstream Communication Protocols')}`, status: true});
                        mappingCalculation = false;
                        usbaCommunicationAndVideoCompatible = true;
                        accessory.dockCompatible.push('USB-A Communication/Video Compatible');
                    }else{
                        compatibilityNotesArray.usbaCommunicationAndVideoCompatible.push({message: 'Product and Accessory USB-A Upstream Communication Protocols are NOT compatible', status: false});
                    }

                }else{
                    compatibilityNotesArray.usbaCommunicationAndVideoCompatible.push({message: 'Product does not have USB-A Upstream Communication Protocols defined, skipping communication protocol compatibility check', status: false});
                }

                //Assess Power and Data logic 
                const chargingoutputType = getAttributeValue(accessory.attributes, 'Charging Output Type');
                
                if(!mappingCalculation){
                    //console.log(usbcCommunicationAndVideoCompatible, usbcPowerCompatible, usbaCommunicationAndVideoCompatible, legacyPowerCompatible, accessory.modelNumber);

                    if(!usbcPowerCompatible && compatibilityNotesArray.usbcPowerCompatible.length == 0){
                        compatibilityNotesArray.usbcPowerCompatible.push({
                            message: 'Product does not have USB-C Charging Port Type',
                            status: false
                        });
                    }
                    if(!legacyPowerCompatible && compatibilityNotesArray.legacyPowerCompatible.length == 0){
                        compatibilityNotesArray.legacyPowerCompatible.push({
                            message: 'Product does not have Barrel/Tip Charging Port Type',
                            status: false
                        });
                    }
                    if(!usbcCommunicationAndVideoCompatible){
                        compatibilityNotesArray.usbcCommunicationAndVideoCompatible.push({
                            message: 'Product does not have USB-C Upstream Communication Protocols defined',
                            status: false
                        });
                    }
                    if(!usbaCommunicationAndVideoCompatible){
                        compatibilityNotesArray.usbaCommunicationAndVideoCompatible.push({
                            message: 'Product does not have USB-A Upstream Communication Protocols defined',
                            status: false
                        });
                    }

                    if((!productPortTypes || productPortTypes.length == 0) && (usbaCommunicationAndVideoCompatible || usbcCommunicationAndVideoCompatible) && (chargingoutputType == 'n/a' || chargingoutputType == 'na' || chargingoutputType == '' || !chargingoutputType)){
                        accessory.showTip = true;
                        accessory.powerTip = 'Power Delivery Not Supported';
                        mappingCalculation = false;  
                    }
                    else if(usbcCommunicationAndVideoCompatible && usbcPowerCompatible){
                        accessory.showTip = true;
                        accessory.powerTip = 'USB-C included';
                    }else if(usbaCommunicationAndVideoCompatible && legacyPowerCompatible){
                        if(isLegacyPowerTipCompatible()){
                        accessory.showTip = true;
                        accessory.powerTip = `${updatedLegacyPowerTip} - included`;
                        }else if(isOtherPowerTipCompatible()){
                        accessory.showTip = true;
                        accessory.powerTip =  `${updatedLegacyPowerTip} - Not included`;
                        }
                    } else if(usbcCommunicationAndVideoCompatible && !usbcPowerCompatible){
                        mappingCalculation = true;
                        isAccessoryResultRemoved = true;
                    } else if(usbaCommunicationAndVideoCompatible && !legacyPowerCompatible){
                        mappingCalculation = true;
                        isAccessoryResultRemoved = true;
                    }else {
                       
                        mappingCalculation = true;
                        isAccessoryResultRemoved = true
                    }
                }
            }
        } 
        
        else if (
            (accessory.subcategory.subcategoryName === 'laptop cases') &&
            accessory.subcategory.isShowFit
        ) {
            if (['Width', 'Height', 'Depth'].every(attrName =>
                    accessory.attributes.some(attr => attr.attributeName === attrName)
                )
            ) {
                compatibilityNotesArray.laptopCaseCompatible.push({message: 'Accessory has Width, Height, and Depth attributes defined for fit calculation.', status: true});
                let thresholds = [];

                const accessoryCasesSubcategory = getAttributeValue(accessory.attributes, 'Case Subcategory',);
                if (accessoryCasesSubcategory === 'Backpacks') {
                    thresholds = BACKPACKS_THRESHOLDS;
                }else{
                    thresholds = SLIPCASE_THRESHOLDS;
                }

                const productWidth = filteredAttributes.find(
                    (attr) => attr.attributeName === 'Width',
                )?.value;
                // console.log('productWidth', productWidth);
                const productHeight = filteredAttributes.find(
                    (attr) => attr.attributeName === 'Height',
                )?.value;
                const productDepth = filteredAttributes.find(
                    (attr) => attr.attributeName === 'Depth',
                )?.value;
                const accessoryWidth = accessory.attributes.find(
                    (acc) => acc.attributeName === 'Width',
                )?.value;
                const accessoryHeight = accessory.attributes.find(
                    (acc) => acc.attributeName === 'Height',
                )?.value;
                const accessoryDepth = accessory.attributes.find(
                    (acc) => acc.attributeName === 'Depth',
                )?.value;
                
                const WidthPercentage = (productWidth / accessoryWidth) * 100;
                const DepthPercentage = (productDepth / accessoryDepth) * 100;
                const HeightPercentage = (productHeight / accessoryHeight) * 100; 

                // Get product dimensions
                const productDims = [
                    { name: 'Width', value: productWidth },
                    { name: 'Height', value: productHeight },
                    { name: 'Depth', value: productDepth },
                ].sort((a, b) => b.value - a.value); // sort largest → smallest

                const productLong = productDims[0].value;
                const productMid = productDims[1].value;
                const productShort = productDims[2].value;

                // Get accessory dimensions
                const accessoryDims = [
                    { name: 'Width', value: accessoryWidth },
                    { name: 'Height', value: accessoryHeight },
                    { name: 'Depth', value: accessoryDepth },
                ].sort((a, b) => b.value - a.value);

                const accessoryLong = accessoryDims[0].value;
                const accessoryMid = accessoryDims[1].value;
                const accessoryShort = accessoryDims[2].value

                // Calculate percentage comparison (how much of the accessory each dimension uses)
                const longDimPercentage = (productLong / accessoryLong) * 100;
                const midDimPercentage = (productMid / accessoryMid) * 100;
                const shortDimPercentage = (productShort / accessoryShort) * 100;
            
                
                const currentBackpacksFitObject = thresholds
                .filter(th => {
                    return (
                    longDimPercentage >= th.min.long &&
                    longDimPercentage <= th.max.long &&
                    midDimPercentage >= th.min.mid &&
                    midDimPercentage <= th.max.mid &&
                    shortDimPercentage >= th.min.short &&
                    shortDimPercentage <= th.max.short
                    );
                })
                .sort((a, b) => a.priority - b.priority);

                // Check if the currentBackpacksFitObject array has a length greater than 0
                if (currentBackpacksFitObject.length > 0) {
                    // Take the first object's fitType and add it to the accessory object
                    accessory.fitType = currentBackpacksFitObject[0]?.fitType;
                    mappingCalculation = false;
                    compatibilityNotesArray.laptopCaseCompatible.push({message: `Product fits within Accessory dimensions with a fit type of '${accessory.fitType}'.`, status: true});
                }else{
                    compatibilityNotesArray.laptopCaseCompatible.push({message: `Product does NOT fit within Accessory dimensions based on defined thresholds. Long Dimensions Percentage is: '${longDimPercentage}', Mid Dimensions Percentage is: '${midDimPercentage}', Short Dimensions Percentage is: '${shortDimPercentage}' `, status: false});
                }
            }else{
                compatibilityNotesArray.laptopCaseCompatible.push({message: 'Accessory is missing one or more of the required Width, Height, or Depth attributes for fit calculation.', status: false});
            } 
           
        } else {
            // Standard attribute matching
            accessory.attributes.forEach((accAttr) => {
            if (accAttr.value !== '' && commonCompatibility.includes(accAttr.attributeName)) {
                const matchingProductAttr = productAttributes.find((prodAttr: any) => 
                prodAttr.attributeName === accAttr.attributeName && 
                prodAttr.value !== ''
                );

                if (matchingProductAttr) {
                // Apply the same matching rules as original function
                if (accAttr.attributeName === 'Display diagonal') {
                    if (parseFloat(matchingProductAttr.value) === parseFloat(accAttr.value)) {
                    matchedAttributes.push(accAttr);
                    } else {
                    unmatchedAttributes.push(accAttr);
                    }
                } else if (accAttr.attributeName === 'AC adapter power' ||
                            accAttr.attributeName === 'USB 3.2 Gen 2 (3.1 Gen 2) Type-C ports quantity') {
                    if (parseInt(matchingProductAttr.value) == parseInt(accAttr.value)) {
                    matchedAttributes.push(accAttr);
                    } else {
                    unmatchedAttributes.push(accAttr);
                    }
                } else if (accessory.subcategory.subcategoryName === 'backpacks') {
                    if (parseInt(matchingProductAttr.value) == parseInt(accAttr.value)) {
                    matchedAttributes.push(accAttr);
                    } else {
                    unmatchedAttributes.push(accAttr);
                    }
                } else {
                    if (matchingProductAttr.value == accAttr.value) {
                    matchedAttributes.push(accAttr);
                    } else {
                    unmatchedAttributes.push(accAttr);
                    }
                }
                } else {
                unmatchedAttributes.push(accAttr);
                }
            }
            });
        }

        // Calculate mapped percentage
        let mappedPercentage = 0;
        const totalAttributes = commonCompatibility.length;

        if (isOEMUnsupported) {
            mappedPercentage = 0;
        } else if (isOEMMatched || (isProductUniversal && isAccessoryUniversal)) {
            mappedPercentage = 100;
        } else if (!mappingCalculation) {
            mappedPercentage = 100;
        } else {
            mappedPercentage = totalAttributes > 0 ? (matchedAttributes.length / totalAttributes) * 100 : 0;
        }

        const isCompatible = mappedPercentage >= 100;

        if(accessory.subcategory.subcategoryName === 'privacy filter'){
            if(matchedAttributes.length > 0 && isCompatible){
                matchedAttributes.forEach((attr) => {
                    if(attr.value.toLowerCase() != 'xxx'){
                        compatibilityNotesArray.privacyScreenCompatible.push({message: `Matched Attribute - ${attr.attributeName}: ${attr.value} indicates that the products are compatible.`, status: true});
                    }
                });
            }else{
                unmatchedAttributes.forEach((attr) => {
                    compatibilityNotesArray.privacyScreenCompatible.push({message: `Unmatched Attribute - ${attr.attributeName}: ${attr.value} indicates that the products are NOT compatible.`, status: false});
                });
            }
        }

        if(accessory.subcategory.subcategoryName === 'security locks' && accessory.subcategory.subcategoryType === 'tablet cases'){
            if(isProductUniversal && isAccessoryUniversal){
                compatibilityNotesArray.securityLockCompatible.push({message: 'Both Product and Accessory are Universal, indicating compatibility.', status: true});
            }
            else if(matchedAttributes.length > 0 && isCompatible){
                matchedAttributes.forEach((attr) => {
                    compatibilityNotesArray.securityLockCompatible.push({message: `Matched Attribute - ${attr.attributeName}: ${attr.value} indicates that the products are compatible.`, status: true});
                });
            }else{
                unmatchedAttributes.forEach((attr) => {
                    compatibilityNotesArray.securityLockCompatible.push({message: `Unmatched Attribute - ${attr.attributeName}: ${attr.value} indicates that the products are NOT compatible.`, status: false});
                });
            }
        }

        if(isOEMMatched){
            compatibilityNotesArray.oemCompatibility.push({message: 'Accessory is listed as a Supported OEM Accessory for the Product, indicating compatibility.', status: true});
        }else if(isOEMUnsupported){
            compatibilityNotesArray.oemCompatibility.push({message: 'Accessory is listed as an Unsupported OEM Accessory for the Product, indicating NOT compatible.', status: false});
        }

        return {
            isCompatible,
            dockCompatible: accessory.dockCompatible,
            powerTip: accessory.powerTip,
            showTip: accessory.showTip,
            mappedPercentage,
            product: {
            _id: ProductData._id,
            productName: ProductData.productName,
            modelNumber: ProductData.modelNumber,
            brand: ProductData.brand
            },
            accessory: {
            _id: accessory._id,
            accessoryName: accessory.accessoryName,
            modelNumber: accessory.modelNumber,
            subcategory: accessory.subcategory.subcategoryName
            },
            matchedAttributes,
            unmatchedAttributes,
            commonCompatibility,
            details: {
            isOEMMatched,
            isOEMUnsupported,
            isProductUniversal,
            isAccessoryUniversal,
            totalAttributes,
            matchedCount: matchedAttributes.length,
            usbcCommunicationAndVideoCompatible,
            usbcPowerCompatible,
            usbaCommunicationAndVideoCompatible,
            legacyPowerCompatible,
            compatibilityNotesArray,
            }
        };
    }
}

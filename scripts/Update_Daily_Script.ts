// import mongoose from 'mongoose';
// import axios from 'axios';
// import * as zlib from 'zlib';
// import * as xml2js from 'xml2js';
// require('dotenv').config();
// import { ProductSchema } from '../src/products/products.schema';
// import { AttributeSchema } from '../src/attributes/attributes.schema'; // adjust path
// import { UnitSchema } from '../src/units/units.schema'; // adjust path

// const Attribute = mongoose.model('Attribute', AttributeSchema);

// // Connect to MongoDB
// async function connectToDatabase() {
//   try {
//     await mongoose.connect(process.env.DB);
//     console.log('✅ Connected to MongoDB');
//   } catch (error) {
//     console.error('❌ Failed to connect to MongoDB:', error);
//   }
// }

// const Product = mongoose.model('Product', ProductSchema);

// // Icecat Credentials & Constants
// const ICECAT_USERNAME = 'abhishek_targus';
// const ICECAT_PASSKEY = '2c6R2xQUHRXveZ8KtsKP2GWngmXSBs41';
// const ICECAT_PASSWORD = 'Abhi@icecat123';
// const DAILY_INDEX_URL = 'https://data.icecat.biz/export/level4/EN/daily.index.xml.gz';
// const TARGET_CATEGORY_IDS = ['151', '222', '897'];

// // Download and unzip XML
// async function fetchAndUnzipXml(url: string): Promise<string> {
//   const response = await axios.get(url, {
//     responseType: 'arraybuffer',
//     auth: { username: ICECAT_USERNAME, password: ICECAT_PASSWORD },
//   });
//   const unzipped = zlib.gunzipSync(response.data);
//   return unzipped.toString('utf-8');
// }

// // Fetch product details
// async function fetchProductDetails(productId: string, lang = 'en'): Promise<any> {
//   const apiUrl = `https://live.icecat.biz/api?shopname=${ICECAT_USERNAME}&lang=${lang}&icecat_id=${productId}&app_key=${ICECAT_PASSKEY}`;
//   try {
//     const response = await axios.get(apiUrl, {
//       auth: { username: ICECAT_USERNAME, password: ICECAT_PASSWORD },
//     });
//     console.log(`✅ Fetched product ${productId} successfully`);
//     return response.data;
//   } catch (error: any) {
//     console.error(`❌ Error fetching product ${productId}:`, error.message);
//     return null;
//   }
// }

// // Main
// async function main() {
//   await connectToDatabase();

//   try {
//     const xml = await fetchAndUnzipXml(DAILY_INDEX_URL);
//     const parser = new xml2js.Parser({ explicitArray: false });
//     const parsed = await parser.parseStringPromise(xml);

//     const files = parsed['ICECAT-interface']?.['files.index']?.file;
//     if (!files) {
//       console.error('❌ No product entries found.');
//       return;
//     }

//     const fileArray = Array.isArray(files) ? files : [files];
//     const filteredProducts = fileArray.filter((entry: any) =>
//       TARGET_CATEGORY_IDS.includes(entry?.$?.Catid)
//     );

//     if (filteredProducts.length === 0) {
//       console.log('❗ No products found in target categories.');
//       return;
//     }

//     const firstFiveProducts = filteredProducts.slice(0);

//     for (const testProduct of firstFiveProducts) {
//       const productId = testProduct?.$?.Product_ID;
//       console.log(`🧪 Testing product ID: ${productId}`);

//       const productData = await fetchProductDetails(productId);
//       if (!productData) {
//         console.log('❌ No product data found');
//         continue;
//       }

//       if (productData?.data) {
//         const data = productData.data;
//         const usefulJson = {
//           IcecatId: data.GeneralInfo.IcecatId,
//           Title: data.GeneralInfo.Title,
//           Brand: data.GeneralInfo.Brand,
//           ProductName: data.GeneralInfo.ProductName,
//           // ProductCode: data.ProductRelated,

//           BrandPartCode: data.GeneralInfo.BrandPartCode,
//           CategoryID: data.GeneralInfo.Category?.CategoryID,
//           CategoryName: data.GeneralInfo.Category?.Name?.Value,
//           ProductFamily: data.GeneralInfo.product_family?.Value,
          

//           FeaturesGroups: (data.FeaturesGroups || [])
//             .filter((group: any) => {
//               const excludedGroups = [
//                 'Sustainability',
//                 'Packaging data',
//                 'Carbon footprint',
//                 'Packaging content',
//                 'Technical details',
//                 'Other features',
//                 'Security',
//               ];
//               const groupName = group?.FeatureGroup?.Name?.Value?.trim();
//               return groupName && !excludedGroups.includes(groupName);
//             })
//             .map((group: any) => ({
//               GroupName: group?.FeatureGroup?.Name?.Value,
//               Features: (group?.Features || []).map((feat: any) => ({
//                 Name: feat?.Feature?.Name?.Value,
//                 Value: feat?.PresentationValue || feat?.Value,
//               })),
//             })),
//         };

        
  
//         const { BrandPartCode, IcecatId } = usefulJson;

//         if (BrandPartCode && IcecatId && usefulJson.FeaturesGroups.length > 0) {
//           const matchedProduct = await Product.findOne({
//             manufacturerPartNumber: { $regex: new RegExp(BrandPartCode, 'i') },
//             icecatReferenceNumber: IcecatId,
//           }).lean();

//           let productDoc;

//           if (matchedProduct) {
//             console.log('✅ Matched Product ID:', matchedProduct._id.toString());
//             productDoc = matchedProduct;
//           } else {
//             console.log('❌ No matching product found in DB. Creating new product...');



//             const attributes: any[] = [];

//             for (const group of usefulJson.FeaturesGroups) {
//               for (const feat of group.Features) {
//                 const featureName = feat?.Name;
//                 const featureValue = feat?.Value;
//                 // 🔍 Find matching attribute

//                 attributes.push({
//                   attributeName: featureName,
//                   value: featureValue,
//                   unit: {
//                     _id: 'dummyUnitId123',
//                     name: 'unit name',
//                   },
//                   _id: new mongoose.Types.ObjectId(),
//                 });


//               }
//             }



//             // Create new product structure
//             const newProduct = {
//               productName: usefulJson.ProductName,
//               manufacturerPartNumber: BrandPartCode,
//               icecatReferenceNumber: IcecatId,
//               description: usefulJson.Title,
              
//               brand: usefulJson.Brand,
//               categoryId: usefulJson.CategoryID,
//               categoryName: usefulJson.CategoryName,
//               productFamily: usefulJson.ProductFamily?.Value,
//               attributes: attributes,
//               icecat_product_name: usefulJson.ProductName,
//               deletedAt: null,
//               addProductFrom: "Daily Index",
//               status: 'active',
//               createdAt: new Date(),
//               updatedAt: new Date(),

              

//             };

//             console.log('New product structure:', newProduct);
//             // const createdProduct = await Product.create(newProduct);
//             // console.log('✅ New product created with ID:', createdProduct._id.toString());
//             // productDoc = createdProduct;
//           }


//           function normalize(str: string): string[] {
//             return str.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').filter(Boolean);
//           }

//           const SPECIAL_ATTRIBUTE_MAP: Record<string, string[][]> = {
//             'cable lock slot type 1': [['cable', 'lock', 'slot', 'type']],
//             'displayport alt mode typec ports': [['usb', 'typec', 'displayport', 'alternate', 'mode']],
//             'usb c pd': [['usb', 'power', 'delivery'], ['usb', 'pd']],
//           };


//           if (matchedProduct && matchedProduct.attributes && usefulJson.FeaturesGroups) {
//             const attributesFromDB = matchedProduct.attributes;

//             for (const group of usefulJson.FeaturesGroups) {
//               for (const feature of group.Features) {
//                 const featureName = feature?.Name;
//                 const normalizedFeature = normalize(featureName);
//                 let matchedAttribute: any = null;

//                 // ✅ Exact match
//                 matchedAttribute = attributesFromDB.find((attr: any) => {
//                   return normalize(attr.attributeName).join(' ') === normalizedFeature.join(' ');
//                 });

//                 // ✅ Special-case match
//                 if (!matchedAttribute) {
//                   matchedAttribute = attributesFromDB.find((attr: any) => {
//                     const normalizedAttr = normalize(attr.attributeName).join(' ');
//                     const aliases = SPECIAL_ATTRIBUTE_MAP[normalizedAttr];
//                     if (!aliases) return false;
//                     return aliases.some(alias => alias.join(' ') === normalizedFeature.join(' '));
//                   });
//                 }

//                 // ✅ Process matched attribute
//                 if (matchedAttribute) {
//                   let finalIcecatValue = feature.Value;

//                   if (normalize(matchedAttribute.attributeName).join(' ') === 'display diagonal') {
//                     const match = finalIcecatValue.match(/\(([\d.]+)\s*["']?\)/);
//                     if (match) {
//                       finalIcecatValue = match[1];
//                     }
//                   }

//                   // console.log(`✅ Matched Attribute: ${matchedAttribute.attributeName}`);
//                   // console.log(`📦 DB Value: ${matchedAttribute.value}`);
//                   // console.log(`📤 Icecat Value: ${finalIcecatValue}`);
//                   // console.log('---------------------------');
//                 }
//               }
//             }
//           } else {
//             console.log('⚠️ No matched product or feature data available');
//           }
//         } else {
//           console.log('⚠️ Skipped: Missing BrandPartCode/IcecatId or no FeaturesGroups found.');
//         }
//       } else {
//         console.log('⚠️ No data found for the selected product.');
//       }
//     }
//   } catch (error: any) {
//     console.error('🔥 Fatal error:', error.message);
//     console.error(error);
//   } finally {
//     await disconnectFromDatabase();
//   }
// }

// async function disconnectFromDatabase() {
//   try {
//     await mongoose.disconnect();
//     console.log('✅ Disconnected from MongoDB');
//   } catch (error) {
//     console.error('❌ Failed to disconnect from MongoDB:', error);
//   }
// }

// main();





import mongoose from 'mongoose';
import axios from 'axios';
import * as zlib from 'zlib';
import * as xml2js from 'xml2js';
require('dotenv').config();
import { ProductSchema } from '../src/products/products.schema';
import { AttributeSchema } from '../src/attributes/attributes.schema';
import { UnitSchema } from '../src/units/units.schema';

const Attribute = mongoose.model('Attribute', AttributeSchema);

// Connect to MongoDB
async function connectToDatabase() {
  try {
    await mongoose.connect(process.env.DB);
    console.log('✅ Connected to MongoDB');
  } catch (error) {
    console.error('❌ Failed to connect to MongoDB:', error);
  }
}

const Product = mongoose.model('Product', ProductSchema);

// Icecat Credentials & Constants
const ICECAT_USERNAME = 'abhishek_targus';
const ICECAT_PASSKEY = '2c6R2xQUHRXveZ8KtsKP2GWngmXSBs41';
const ICECAT_PASSWORD = 'Abhi@icecat123';
const DAILY_INDEX_URL = 'https://data.icecat.biz/export/level4/EN/daily.index.xml.gz';
const TARGET_CATEGORY_IDS = ['151', '222', '897'];

// Allowed attributes for categoryId '222'
const ALLOWED_ATTRIBUTES_FOR_CATEGORY_222 = [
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

// Allowed attributes for categoryId '151' (laptops and tablets)
const ALLOWED_ATTRIBUTES_FOR_CATEGORY_151 = [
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

// Download and unzip XML
async function fetchAndUnzipXml(url: string): Promise<string> {
  const response = await axios.get(url, {
    responseType: 'arraybuffer',
    auth: { username: ICECAT_USERNAME, password: ICECAT_PASSWORD },
  });
  const unzipped = zlib.gunzipSync(response.data);
  return unzipped.toString('utf-8');
}

// Fetch product details
async function fetchProductDetails(productId: string, lang = 'en'): Promise<any> {
  const apiUrl = `https://live.icecat.biz/api?shopname=${ICECAT_USERNAME}&lang=${lang}&icecat_id=${productId}&app_key=${ICECAT_PASSKEY}`;
  try {
    const response = await axios.get(apiUrl, {
      auth: { username: ICECAT_USERNAME, password: ICECAT_PASSWORD },
    });
    console.log(`✅ Fetched product ${productId} successfully`);
    return response.data;
  } catch (error: any) {
    console.error(`❌ Error fetching product ${productId}:`, error.message);
    return null;
  }
}

// Main
async function main() {
  await connectToDatabase();

  try {
    const xml = await fetchAndUnzipXml(DAILY_INDEX_URL);
    const parser = new xml2js.Parser({ explicitArray: false });
    const parsed = await parser.parseStringPromise(xml);

    const files = parsed['ICECAT-interface']?.['files.index']?.file;
    if (!files) {
      console.error('❌ No product entries found.');
      return;
    }

    const fileArray = Array.isArray(files) ? files : [files];
    const filteredProducts = fileArray.filter((entry: any) =>
      TARGET_CATEGORY_IDS.includes(entry?.$?.Catid)
    );

    if (filteredProducts.length === 0) {
      console.log('❗ No products found in target categories.');
      return;
    }

    const firstFiveProducts = filteredProducts.slice(0, 1);

    for (const testProduct of firstFiveProducts) {
      const productId = testProduct?.$?.Product_ID;
      console.log(`🧪 Testing product ID: ${productId}`);

      const productData = await fetchProductDetails(productId);
      if (!productData) {
        console.log('❌ No product data found');
        continue;
      }

      if (productData?.data) {
        const data = productData.data;
        const usefulJson = {
          IcecatId: data.GeneralInfo.IcecatId,
          Title: data.GeneralInfo.Title?.replace(
          /[\/?=]/g,
          ' ',
        ),
          modelNumber: data.GeneralInfo.ProductName,
          Brand: data.GeneralInfo.Brand,
          ProductName: data.GeneralInfo.ProductName,
          model: data.GeneralInfo.ProductFamily?.Value + ' ' + data.GeneralInfo.ProductSeries?.Value,
          BrandPartCode: data.GeneralInfo.BrandPartCode,
          CategoryID: data.GeneralInfo.Category?.CategoryID,
          CategoryName: data.GeneralInfo.Category?.Name?.Value,
          ProductFamily: data.GeneralInfo.ProductFamily?.Value,
          description: data.GeneralInfo.SummaryDescription
            ?.LongSummaryDescription,
          FeaturesGroups: (data.FeaturesGroups || [])
            .filter((group: any) => {
              const excludedGroups = [
                'Sustainability',
                'Packaging data',
                'Carbon footprint',
                'Packaging content',
                'Technical details',
                'Other features',
                'Security',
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
            })),
        };

      // console.log('Useful JSON:', usefulJson);
        console.log('----------------------------------');
        const { BrandPartCode, IcecatId } = usefulJson;

        if (BrandPartCode && IcecatId && usefulJson.FeaturesGroups.length > 0) {
          const matchedProduct = await Product.findOne({
            manufacturerPartNumber: { $regex: new RegExp(BrandPartCode, 'i') },
            icecatReferenceNumber: IcecatId,
          }).lean();

          let productDoc;

          if (matchedProduct) {
            console.log('✅ Matched Product ID:', matchedProduct._id.toString());
            productDoc = matchedProduct;
          } else {
            console.log('❌ No matching product found in DB. Creating new product...');

            const attributes: any[] = [];

            for (const group of usefulJson.FeaturesGroups) {
              for (const feat of group.Features) {
                const featureName = feat?.Name;
                const featureValue = feat?.Value;

                // Filter attributes based on categoryId
                if (usefulJson.CategoryID === '222') {
                  if (ALLOWED_ATTRIBUTES_FOR_CATEGORY_222.includes(featureName)) {
                    attributes.push({
                      attributeName: featureName,
                      value: featureValue,
                      unit: {
                        _id: 'dummyUnitId123',
                        name: 'unit name',
                      },
                      _id: new mongoose.Types.ObjectId(),
                    });
                  }
                } else if (usefulJson.CategoryID === '151') {
                  if (ALLOWED_ATTRIBUTES_FOR_CATEGORY_151.includes(featureName)) {
                    attributes.push({
                      attributeName: featureName,
                      value: featureValue,
                      unit: {
                        _id: 'dummyUnitId123',
                        name: 'unit name',
                      },
                      _id: new mongoose.Types.ObjectId(),
                    });
                  }
                } else {
                  // For other categories, include all attributes
                  console.log("⚠️ Skipped: Category ID not in allowed list.");
                }
              }
            }

            // Create new product structure
            const newProduct = {
              productName: usefulJson.ProductName,
              manufacturerPartNumber: BrandPartCode,
              icecatReferenceNumber: IcecatId,
              description: usefulJson.Title,
              brand: usefulJson.Brand,
              modelNumber: usefulJson.modelNumber,
              model: usefulJson.model,
              productFamily: usefulJson.ProductFamily,
            
              icecat_product_name: usefulJson.ProductName,
              deletedAt: null,
              addProductFrom: "DailyIndex",
              status: 'pending',
              createdAt: new Date(),
              updatedAt: new Date(),
              attributes: attributes,
            };

            console.log('New product structure:', newProduct);
            // const createdProduct = await Product.create(newProduct);
            // console.log('✅ New product created with ID:', createdProduct._id.toString());
            // productDoc = createdProduct;
          }

          function normalize(str: string): string[] {
            return str.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').filter(Boolean);
          }

          const SPECIAL_ATTRIBUTE_MAP: Record<string, string[][]> = {
            'cable lock slot type 1': [['cable', 'lock', 'slot', 'type']],
            'displayport alt mode typec ports': [['usb', 'typec', 'displayport', 'alternate', 'mode']],
            'usb c pd': [['usb', 'power', 'delivery'], ['usb', 'pd']],
          };

          if (matchedProduct && matchedProduct.attributes && usefulJson.FeaturesGroups) {
            const attributesFromDB = matchedProduct.attributes;

            for (const group of usefulJson.FeaturesGroups) {
              for (const feature of group.Features) {
                const featureName = feature?.Name;
                const normalizedFeature = normalize(featureName);
                let matchedAttribute: any = null;

                // ✅ Exact match
                matchedAttribute = attributesFromDB.find((attr: any) => {
                  return normalize(attr.attributeName).join(' ') === normalizedFeature.join(' ');
                });

                // ✅ Special-case match
                if (!matchedAttribute) {
                  matchedAttribute = attributesFromDB.find((attr: any) => {
                    const normalizedAttr = normalize(attr.attributeName).join(' ');
                    const aliases = SPECIAL_ATTRIBUTE_MAP[normalizedAttr];
                    if (!aliases) return false;
                    return aliases.some(alias => alias.join(' ') === normalizedFeature.join(' '));
                  });
                }

                // ✅ Process matched attribute
                if (matchedAttribute) {
                  let finalIcecatValue = feature.Value;

                  if (normalize(matchedAttribute.attributeName).join(' ') === 'display diagonal') {
                    const match = finalIcecatValue.match(/\(([\d.]+)\s*["']?\)/);
                    if (match) {
                      finalIcecatValue = match[1];
                    }
                  }

                  console.log(`✅ Matched Attribute: ${matchedAttribute.attributeName}`);
                  console.log(`📦 DB Value: ${matchedAttribute.value}`);
                  console.log(`📤 Icecat Value: ${finalIcecatValue}`);
                  console.log('---------------------------');
                }
              }
            }
          } else {
            console.log('⚠️ No matched product or feature data available');
          }
        } else {
          console.log('⚠️ Skipped: Missing BrandPartCode/IcecatId or no FeaturesGroups found.');
        }
      } else {
        console.log('⚠️ No data found for the selected product.');
      }
    }
  } catch (error: any) {
    console.error('🔥 Fatal error:', error.message);
    console.error(error);
  } finally {
    await disconnectFromDatabase();
  }
}

async function disconnectFromDatabase() {
  try {
    await mongoose.disconnect();
    console.log('✅ Disconnected from MongoDB');
  } catch (error) {
    console.error('❌ Failed to disconnect from MongoDB:', error);
  }
}

main();



// import mongoose from 'mongoose';
// import * as dotenv from 'dotenv';
// import * as XLSX from 'xlsx';

// import { Product, ProductSchema } from '../src/products/products.schema';
// import { Region, RegionSchema } from '../src/regions/regions.schema';
// import { Category, CategorySchema } from '../src/categories/categories.schema';

// dotenv.config();

// const ProductModel = mongoose.model(Product.name, ProductSchema, 'products');
// const RegionModel = mongoose.model(Region.name, RegionSchema, 'regions');
// const CategoryModel = mongoose.model(Category.name, CategorySchema, 'categories');

// // Fixed attribute keys (React wale format se liye)
// const fixedAttributeKeys = [
//   "AC adapter power", "Charging port type", "USB-C PD", "USB-C Voltage", "AC input voltage",
//   "Legacy AC adapter tip size", "Legacy Power Tip", "Display diagonal", "Display resolution",
//   "ASPECT RATIO", "Touchscreen", "DisplayPorts quantity", "HDMI ports quantity", "DVI port",
//   "Cable lock slot", "Cable lock slot type (1)", "Cable lock slot type (2)", "Universal",
//   "Number of USB-A Ports", "USB 3.2 GEN 2 (3.1 GEN 2) TYPE-A PORTS QUANTITY",
//   "USB 3.2 Gen 1 (3.1 Gen 1) Type-A ports quantity ", "USB 2.0 Type-A Ports Quantity",
//   "USB 2.0 ports quantity", "Number of USB-C Ports", "USB 2.0 Type-C Ports",
//   "USB 3.2 GEN 1 (3.1 Gen 1) TYPE-C PORTS QUANTITY", "USB 3.2 Gen 2 (3.1 Gen 2) Type-C ports quantity",
//   "DisplayPort Alt Mode Type-C Ports", "Thunderbolt 3 Type-C Ports", "Thunderbolt 4 Type-C Ports",
//   "USB4 Type-C ports", "Thunderbolt 5 Type C Ports", "Combo headphone/mic port",
//   "Ethernet LAN (RJ-45) ports", "Wi-Fi", "Wi-Fi standards", "Bluetooth",
//   "Width", "Depth", "Height", "Weight", "Form factor", "Front camera",
//   "Front camera resolution", "Height (rear)", "AC input frequency", "Height (front)",
// ];

// const sanitize = (str: string) =>
//   (str || "").replace(/\r?\n|\r/g, " ").replace(/"/g, '""');

// // --- Database connection ---
// async function connectToDatabase() {
//   await mongoose.connect(process.env.DB as string, {
//     maxPoolSize: 20,
//     serverSelectionTimeoutMS: 15000,
//     socketTimeoutMS: 60000,
//     bufferCommands: false,
//   });
//   console.log("✅ Connected to MongoDB");
// }

// // --- Main processing ---
// async function fetchAndExport() {
//   // Ye query wahi hai jo aapne di thi
//   const query = {
//     attributes: {
//       $elemMatch: {
//         attributeName: { $in: ["Width", "Height", "Depth", "Weight"] },
//         value: {
//           $type: "string",
//           $nin: [""],
//           $not: {
//             $regex: "^[0-9]+(\\.[0-9]+)?\\s?(mm|cm|in|inch|kg|g|lbs|pound)?$",
//             $options: "i",
//           },
//         },
//       },
//     },
//   };

//   const results = await ProductModel.find(query)
//     .populate('regions', 'regionName')
//     .lean();

//   console.log(`📊 Found ${results.length} invalid products`);

//   // Prepare rows for Excel
//   const rows: any[] = results.map((item: any) => {
//     const row: any = {
//       ProductId: sanitize(item._id.toString()),
//       Regions: sanitize(item.regions?.map((r: any) => r.regionName).join("; ") || ""),
//       ModelNumber: sanitize(item.modelNumber || ""),
//       Model: sanitize(item.model || ""),
//       Brand: sanitize(item.brand || ""),
//       DisplayName: sanitize(item.displayName || ""),
//       Master: sanitize(item.Master ? "YES" : "NO"),
//     };

//     fixedAttributeKeys.forEach((attrName) => {
//       const attr = item.attributes?.find((a: any) => a.attributeName === attrName);
//       row[attrName] = sanitize(attr ? attr.value || "" : "");
//     });

//     return row;
//   });

//   // Convert to Excel
//   const worksheet = XLSX.utils.json_to_sheet(rows);
//   const workbook = XLSX.utils.book_new();
//   XLSX.utils.book_append_sheet(workbook, worksheet, "Invalid Dimensions");

//   const now = new Date();
//   const filename = `Invalid_Dimensions_${now.toISOString().slice(0, 19).replace(/[:T]/g, "-")}.xlsx`;

//   XLSX.writeFile(workbook, filename);
//   console.log(`✅ Exported to ${filename}`);
// }

// // --- Main runner ---
// async function main() {
//   await connectToDatabase();
//   await fetchAndExport();
//   await mongoose.disconnect();
//   console.log("🔌 Disconnected from MongoDB");
// }

// main().catch((err) => {
//   console.error("❌ Script failed:", err);
//   process.exit(1);
// });


// ---------------------------------
import mongoose from 'mongoose';
import * as dotenv from 'dotenv';
import * as XLSX from 'xlsx';

import { Product, ProductSchema } from '../src/products/products.schema';
import { Region, RegionSchema } from '../src/regions/regions.schema';

dotenv.config();

const ProductModel = mongoose.model(Product.name, ProductSchema, 'products');
const RegionModel = mongoose.model(Region.name, RegionSchema, 'regions');

const sanitize = (str: string) =>
  (str || "").replace(/\r?\n|\r/g, " ").replace(/"/g, '""');

async function connectToDatabase() {
  await mongoose.connect(process.env.DB as string);
  console.log("✅ Connected to MongoDB");
}

async function fetchAndExport() {
  const query = {
    attributes: {
      $elemMatch: {
        attributeName: { $in: ["Width", "Height", "Depth", "Weight"] },
        value: {
          $type: "string",
          $nin: [""],
          $not: {
            $regex: "^[0-9]+(\\.[0-9]+)?\\s?(mm|cm|in|inch|kg|g|lbs|pound)?$",
            $options: "i",
          },
        },
      },
    },
  };

  const results = await ProductModel.find(query)
    .populate('regions', 'regionName')
    .lean();

  console.log(`📊 Found ${results.length} invalid products`);

  const rows = results.map((item: any) => {
    const row: any = {
      ProductId: sanitize(item._id.toString()),
      Regions: sanitize(item.regions?.map((r: any) => r.regionName).join("; ") || ""),
      ModelNumber: sanitize(item.modelNumber || ""),
      Model: sanitize(item.model || ""),
      Brand: sanitize(item.brand || ""),
      DisplayName: sanitize(item.displayName || ""),
      Master: sanitize(item.Master ? "YES" : "NO"),
    };

    const fixedAttributeKeys = [
      "AC adapter power","Charging port type","USB-C PD","USB-C Voltage","AC input voltage",
      "Legacy AC adapter tip size","Legacy Power Tip","Display diagonal","Display resolution",
      "ASPECT RATIO","Touchscreen","DisplayPorts quantity","HDMI ports quantity","DVI port",
      "Cable lock slot","Cable lock slot type (1)","Cable lock slot type (2)","Universal",
      "Number of USB-A Ports","USB 3.2 GEN 2 (3.1 GEN 2) TYPE-A PORTS QUANTITY",
      "USB 3.2 Gen 1 (3.1 Gen 1) Type-A ports quantity ","USB 2.0 Type-A Ports Quantity",
      "USB 2.0 ports quantity","Number of USB-C Ports","USB 2.0 Type-C Ports",
      "USB 3.2 GEN 1 (3.1 Gen 1) TYPE-C PORTS QUANTITY","USB 3.2 Gen 2 (3.1 Gen 2) Type-C ports quantity",
      "DisplayPort Alt Mode Type-C Ports","Thunderbolt 3 Type-C Ports","Thunderbolt 4 Type-C Ports",
      "USB4 Type-C ports","Thunderbolt 5 Type C Ports","Combo headphone/mic port",
      "Ethernet LAN (RJ-45) ports","Wi-Fi","Wi-Fi standards","Bluetooth",
      "Width","Depth","Height","Weight","Form factor","Front camera",
      "Front camera resolution","Height (rear)","AC input frequency","Height (front)"
    ];

    fixedAttributeKeys.forEach((attrName) => {
      const attr = item.attributes?.find((a: any) => a.attributeName === attrName);

      // Normal value
      row[attrName] = sanitize(attr ? attr.value || "" : "");

      // ✅ Combined Unit Columns
      if (["Width","Depth","Height"].includes(attrName)) {
        row["Width, Depth, Height (Unit)"] = sanitize(attr?.unit?.name || "");
      }
      if (attrName === "Weight") {
        row["Weight (Unit)"] = sanitize(attr?.unit?.name || "");
      }
      if (["Height (rear)","Height (front)"].includes(attrName)) {
        row["Height front/rear (Unit)"] = sanitize(attr?.unit?.name || "");
      }
      if (attrName === "Legacy AC adapter tip size") {
        row["Legacy AC adapter tip size (Unit)"] = sanitize(attr?.unit?.name || "");
      }
    });

    return row;
  });

  // === Header Groups ===
  const attributeGroups: any = {
    'Power': [
      'AC adapter power','Charging port type','USB-C PD','USB-C Voltage','AC input voltage',
      'Legacy AC adapter tip size','Legacy AC adapter tip size (Unit)','Legacy Power Tip'
    ],
    'Display': ['Display diagonal','Display resolution','ASPECT RATIO','Touchscreen'],
    'Video Ports': ['DisplayPorts quantity','HDMI ports quantity','DVI port'],
    'Cable Locks': ['Cable lock slot','Cable lock slot type (1)','Cable lock slot type (2)','Universal'],
    'Type-A ports': [
      'Number of USB-A Ports','USB 3.2 GEN 2 (3.1 GEN 2) TYPE-A PORTS QUANTITY',
      'USB 3.2 Gen 1 (3.1 Gen 1) Type-A ports quantity ','USB 2.0 Type-A Ports Quantity','USB 2.0 ports quantity'
    ],
    'Type-C Ports': [
      'Number of USB-C Ports','USB 2.0 Type-C Ports','USB 3.2 GEN 1 (3.1 Gen 1) TYPE-C PORTS QUANTITY',
      'USB 3.2 Gen 2 (3.1 Gen 2) Type-C ports quantity','DisplayPort Alt Mode Type-C Ports',
      'Thunderbolt 3 Type-C Ports','Thunderbolt 4 Type-C Ports','USB4 Type-C ports','Thunderbolt 5 Type C Ports'
    ],
    'Audio Ports': ['Combo headphone/mic port'],
    'Communication': ['Ethernet LAN (RJ-45) ports','Wi-Fi','Wi-Fi standards','Bluetooth'],
    'Dimensions': [
      'Width','Depth','Height','Width, Depth, Height (Unit)',
      'Weight','Weight (Unit)',
      'Height (rear)','Height (front)','Height front/rear (Unit)'
    ],
    'Others': ['Form factor','Front camera','Front camera resolution','AC input frequency']
  };

  const orderedHeaders = [
    'ProductId','Regions','ModelNumber','Model','Brand','DisplayName','Master',
    ...Object.values(attributeGroups).flat()
  ];

  // Group Header Row
  const groupHeaderRow = orderedHeaders.map((key) => {
    for (const g in attributeGroups) {
      if (attributeGroups[g].includes(key)) return g;
    }
    return "";
  });

  // Attribute Header Row
  const attributeHeaderRow = orderedHeaders;

  // Custom Data Row
  const customData = "GAF generated / EUROPE, ASIA-PACIFIC, UNITED KINGDOM, CANADA ,AUSTRALIA & NEW ZEALAND ,UNITED STATES / M4Z01PA#abg (HP product or part number) ,21MC or 21MC006PFJ (Lenovo Type or Machine or Type or Model (MTM) number) ,Surface_Go_2_1926 (Microsoft System SKU), NX.MJNSA.001 (Acer part number)  Not used for master model or generic model listing for entire model family  / Model ,family,series and model number like Aspire and E1-572G-74504G1TDnkk /  brand/ GAF generated from Model with (Model Number) appended. /GAF Generated / number (in watts)like, 65 blank/ Barrel DC-in-jack USB-C USB microB blank/ Yes No blank/ number like 19.5 blank /number like 19.5 blank /number like 4.5 blank /millimeter inch blank /Tip name like 3H1 or 3H2 3H2 3W blank /Number (incehs only) like 15.6 blank /resolution like 1366 x 768/ ratio like 16:9 (not decimal)/ Yes No blank /quantity blank/ quantity blank /quantity blank /quantity blank/ lock type like, Kensington® T-bar™ Kensington® Nano Noble® WEDGELOCK® Surface Mount lock slot (if no lock slot) blank /lock type like, Kensington® T-bar™ Kensington® Nano Noble® WEDGELOCK® blank /Yes (if locktype is unknown) blank /quantity blank/ quantity blank /quantity blank /quantity blank /quantity blank /quantity blank /quantity blank /quantity blank /quantity blank /quantity blank/ quantity blank/ quantity blank / quantity blank /  quantity blank /quantity blank/ Yes No blank /like 802.11 a or b or n blank /Yes No blank/ number like 317.2 blank /number like 285.6 blank /number like 19.5 blank/ millimeter centimeter meter inch yard blank /number like 1.5 blank /grams kilograms pounds blank /Like clam shell 2-in-1 tablet blank /Yes No blank /Like 5MP blank /number like 19.5 blank /like 60 Hz blank /number like 19.5 blank /millimeter centimeter meter inch blank";
  const customDataArray = customData.split('/').map(item => item.trim());
  const customDataRow = orderedHeaders.map((_, i) => customDataArray[i] || "blank");

  // Data rows
  const dataRows = rows.map((row) => orderedHeaders.map((h) => row[h as string] || ""));

  // Final sheetData
  const sheetData = [groupHeaderRow, attributeHeaderRow, customDataRow, ...dataRows];

  const worksheet = XLSX.utils.aoa_to_sheet(sheetData);

  // Merge group headers
  const merges: XLSX.Range[] = [];
  let lastGroup = "";
  let startIndex = 0;
  groupHeaderRow.forEach((group, i) => {
    if (group !== lastGroup) {
      if (lastGroup && i - startIndex > 1) {
        merges.push({ s: { r: 0, c: startIndex }, e: { r: 0, c: i - 1 } });
      }
      startIndex = i;
      lastGroup = group;
    }
    if (i === groupHeaderRow.length - 1 && group && i - startIndex >= 1) {
      merges.push({ s: { r: 0, c: startIndex }, e: { r: 0, c: i } });
    }
  });
  worksheet["!merges"] = merges;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Invalid Dimensions");

  const now = new Date();
  const filename = `Invalid_Values_${now.toISOString().slice(0, 19).replace(/[:T]/g, "-")}.xlsx`;
  XLSX.writeFile(workbook, filename);
  console.log(`✅ Exported to ${filename}`);
}

async function main() {
  await connectToDatabase();
  await fetchAndExport();
  await mongoose.disconnect();
}

main().catch(console.error);

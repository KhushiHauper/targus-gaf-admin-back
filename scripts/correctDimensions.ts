
// import mongoose from 'mongoose';
// import * as dotenv from 'dotenv';

// import { Product, ProductSchema } from '../src/products/products.schema';
// import { Region, RegionSchema } from '../src/regions/regions.schema';
// import { Category, CategorySchema } from '../src/categories/categories.schema';
// import { Unit, UnitSchema } from '../src/units/units.schema';

// dotenv.config();

// const ProductModel = mongoose.model(Product.name, ProductSchema, 'products');
// const RegionModel = mongoose.model(Region.name, RegionSchema, 'regions');
// const CategoryModel = mongoose.model(Category.name, CategorySchema, 'categories');
// const UnitModel = mongoose.model(Unit.name, UnitSchema, 'units');

// // 🌍 Region to Measurement System mapping - Only US is Imperial
// const regionSystemMap: Record<string, string> = {
//   "United States": "Imperial",
//   "United Kingdom": "Metric",
//   "Canada": "Metric",
//   "Europe": "Metric",
//   "Australia & New Zealand": "Metric",
//   "ANZ": "Metric",
//   "Asia-Pacific": "Metric",
//   "Neutral": "Metric"
// };

// // 🗂️ Unit map (name -> ObjectId)
// let unitMap: Record<string, mongoose.Types.ObjectId> = {};

// // 📥 Load units from DB
// async function loadUnits() {
//   const units = await UnitModel.find({ 
//     name: { $in: ["Inch", "Millimeter", "Kilogram", "Pound"] } 
//   }).select("_id name");
  
//   units.forEach(u => {
//     unitMap[u.name] = u._id;
//   });
//   console.log("✅ Units loaded:", unitMap);
// }

// // 🚨 Helper: Check if value is mixed/messy and should be skipped
// function isMixedValue(value: string, attributeName: string): boolean {
//   // Check if value exists and is not null/undefined
//   if (!value || value === null || value === undefined) {
//     return true; // Skip null/undefined values
//   }

//   const cleanValue = value.toString().trim();
//   const lowerValue = cleanValue.toLowerCase();

//   // Count how many dimension keywords appear in the value
//   const dimensionKeywords = ['width', 'height', 'depth', 'length', 'weight'];
//   const foundKeywords = dimensionKeywords.filter(keyword => 
//     lowerValue.includes(keyword + ':') || lowerValue.includes(keyword + ' ')
//   );

//   // If more than one dimension keyword found, it's a mixed value
//   if (foundKeywords.length > 1) {
//     return true;
//   }

//   // Additional check: if value is unusually long (>50 chars) and contains multiple numbers
//   if (cleanValue.length > 50) {
//     const numbers = cleanValue.match(/\d+\.?\d*/g) || [];
//     if (numbers.length > 2) {
//       return true;
//     }
//   }

//   return false;
// }

// // 🔍 Helper: Extract unit from value string with smart attribute-specific parsing (updated for weight)
// function extractUnitFromValue(value: string, attributeName?: string): { numericValue: number; detectedUnit: string | null } {
//   const cleanValue = value.toString().trim();
//   const lowerValue = cleanValue.toLowerCase();
//   const lowerAttrName = attributeName?.toLowerCase() || "";

//   // 🎯 Smart extraction for mixed values (e.g., "Width: 14.11 in. Height: 0.67 in.")
//   if (attributeName && lowerValue.includes(lowerAttrName + ":")) {
//     // Create pattern to find "attributeName: value unit"
//     const patterns = [
//       // Dimension patterns
//       new RegExp(`${lowerAttrName}:\\s*([\\d.]+)\\s*in\\.?`, 'i'),
//       new RegExp(`${lowerAttrName}:\\s*([\\d.]+)\\s*inch`, 'i'),
//       new RegExp(`${lowerAttrName}:\\s*([\\d.]+)\\s*mm`, 'i'),
//       new RegExp(`${lowerAttrName}:\\s*([\\d.]+)\\s*millimeter`, 'i'),
//       new RegExp(`${lowerAttrName}:\\s*([\\d.]+)\\s*cm`, 'i'),
//       new RegExp(`${lowerAttrName}:\\s*([\\d.]+)\\s*centimeter`, 'i'),
//       // Weight patterns
//       new RegExp(`${lowerAttrName}:\\s*([\\d.]+)\\s*kg`, 'i'),
//       new RegExp(`${lowerAttrName}:\\s*([\\d.]+)\\s*kilogram`, 'i'),
//       new RegExp(`${lowerAttrName}:\\s*([\\d.]+)\\s*gm`, 'i'),
//       new RegExp(`${lowerAttrName}:\\s*([\\d.]+)\\s*gram`, 'i'),
//       new RegExp(`${lowerAttrName}:\\s*([\\d.]+)\\s*lb`, 'i'),
//       new RegExp(`${lowerAttrName}:\\s*([\\d.]+)\\s*pound`, 'i'),
//     ];

//     for (const pattern of patterns) {
//       const match = cleanValue.match(pattern);
//       if (match) {
//         const numericValue = parseFloat(match[1]);
//         let detectedUnit = null;
        
//         if (pattern.source.includes('in')) detectedUnit = 'in';
//         else if (pattern.source.includes('mm')) detectedUnit = 'mm';
//         else if (pattern.source.includes('cm')) detectedUnit = 'cm';
//         else if (pattern.source.includes('kg') || pattern.source.includes('kilogram')) detectedUnit = 'kg';
//         else if (pattern.source.includes('gm') || pattern.source.includes('gram')) detectedUnit = 'g';
//         else if (pattern.source.includes('lb') || pattern.source.includes('pound')) detectedUnit = 'lb';
        
//         return { numericValue, detectedUnit };
//       }
//     }
//   }

//   // 📝 Default parsing (existing logic + weight units)
//   // Weight units
//   if (lowerValue.includes('kg') || lowerValue.includes('kilogram')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'kg' };
//   }

//   if (lowerValue.includes('gm') || lowerValue.includes('gram')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'g' };
//   }

//   if (lowerValue.includes('lb') || lowerValue.includes('pound')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'lb' };
//   }

//   // Dimension units
//   if (lowerValue.includes('mm') || lowerValue.includes('millimeter')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'mm' };
//   }

//   if (lowerValue.includes('cm') || lowerValue.includes('centimeter')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'cm' };
//   }

//   if (lowerValue.includes('in') || lowerValue.includes('inch')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'in' };
//   }

//   // No unit detected, just numeric value
//   const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//   return { numericValue: numeric, detectedUnit: null };
// }

// // 📏 Helper: convert values between dimension units
// function convertToMillimeters(value: number, fromUnit: string): number {
//   switch (fromUnit) {
//     case 'mm': return value;
//     case 'cm': return value * 10;
//     case 'in': return value * 25.4;
//     default: return value;
//   }
// }

// function convertToInches(valueInMm: number): number {
//   return valueInMm / 25.4;
// }

// // ⚖️ Helper: convert values between weight units
// function convertToKilograms(value: number, fromUnit: string): number {
//   switch (fromUnit) {
//     case 'kg': return value;
//     case 'g': return value / 1000;
//     case 'lb': return value * 0.453592;
//     default: return value;
//   }
// }

// function convertToPounds(valueInKg: number): number {
//   return valueInKg / 0.453592;
// }

// // 📏 Helper: count digits before decimal with smart parsing
// function countWholeDigits(value: string, attributeName?: string): number {
//   const { numericValue } = extractUnitFromValue(value, attributeName);
//   if (isNaN(numericValue)) return 0;

//   const wholeNumber = Math.floor(Math.abs(numericValue));
//   return wholeNumber.toString().length;
// }

// // 📏 Helper: determine if dimension value should be treated as millimeters based on laptop rules ONLY
// function shouldTreatAsMillimeters(attributeName: string, value: string, categoryName: string): boolean {
//   const wholeDigits = countWholeDigits(value, attributeName);
//   const lowerAttrName = attributeName.toLowerCase();
//   const lowerCategoryName = categoryName.toLowerCase();

//   // ⚠️ LAPTOP-ONLY RULES: Apply dimension detection rules ONLY for laptops
//   if (lowerCategoryName === "laptop") {
//     if (lowerAttrName === "width" || lowerAttrName === "depth") {
//       return wholeDigits === 3; // 312mm pattern
//     }

//     if (lowerAttrName === "height" || lowerAttrName === "height(front)" || lowerAttrName === "height(rear)") {
//       return wholeDigits === 2; // 19mm pattern
//     }
//   }

//   // For tablets or any other category, do not apply laptop-specific rules
//   return false;
// }

// // ⚖️ Helper: determine if weight value should be treated as grams (4+ digits)
// function shouldTreatAsGrams(value: string, attributeName: string): boolean {
//   const { numericValue } = extractUnitFromValue(value, attributeName);
//   if (isNaN(numericValue)) return false;

//   const wholeDigits = Math.floor(Math.abs(numericValue)).toString().length;
  
//   // If 4+ digits and no explicit unit detected, treat as grams
//   return wholeDigits >= 4;
// }

// // 🏷️ Helper: classify tablet dimensions into Long, Mid, Short
// function classifyTabletDimensions(attributes: any[]): { Long: any | null, Mid: any | null, Short: any | null } {
//   const dimensionAttrs = attributes.filter(attr => {
//     const name = attr.attributeName?.toLowerCase();
//     return ["width", "depth", "height", "length"].includes(name);
//   });

//   if (dimensionAttrs.length === 0) {
//     return { Long: null, Mid: null, Short: null };
//   }

//   // Extract numeric values and sort by value (using smart parsing)
//   const dimensionsWithValues = dimensionAttrs
//     .map(attr => {
//       const { numericValue } = extractUnitFromValue(attr.value || "0", attr.attributeName);
//       return { attr, numericValue };
//     })
//     .filter(d => !isNaN(d.numericValue))
//     .sort((a, b) => b.numericValue - a.numericValue); // Sort descending

//   // Assign Long, Mid, Short based on sorted values
//   const result = { Long: null, Mid: null, Short: null };
  
//   if (dimensionsWithValues.length >= 1) result.Long = dimensionsWithValues[0].attr;
//   if (dimensionsWithValues.length >= 2) result.Mid = dimensionsWithValues[1].attr;
//   if (dimensionsWithValues.length >= 3) result.Short = dimensionsWithValues[2].attr;

//   return result;
// }

// // 📱 Helper: determine if tablet dimensions should be treated as millimeters
// function shouldTabletDimensionsBeTreatedAsMillimeters(Long: any, Mid: any, Short: any): boolean {
//   // Check if we have the required dimensions
//   const longDigits = Long ? countWholeDigits(Long.value, Long.attributeName) : 0;
//   const midDigits = Mid ? countWholeDigits(Mid.value, Mid.attributeName) : 0;
//   const shortDigits = Short ? countWholeDigits(Short.value, Short.attributeName) : 0;

//   // Rule 1: All three dimensions present
//   if (Long && Mid && Short) {
//     if ((longDigits === 3) && (midDigits === 3) && (shortDigits === 2)) {
//       return true;
//     }
//   }

//   // Rule 2: Some dimensions present  
//   if (Long && Mid && Short) {
//     // Already handled in Rule 1
//   } else if ((Long && Mid) || (Long && Short) || (Mid && Short)) {
//     const hasLongOrMidWith3Digits = (Long && longDigits === 3) || (Mid && midDigits === 3);
//     const hasShortWith1Or2Digits = Short && (shortDigits === 1 || shortDigits === 2);
    
//     if (hasLongOrMidWith3Digits && hasShortWith1Or2Digits) {
//       return true;
//     }
//   }

//   // Rule 3: Any single dimension matches pattern
//   const hasLongOrMidWith3Digits = (Long && longDigits === 3) || (Mid && midDigits === 3);
//   const hasShortWith2Or3Digits = Short && (shortDigits === 2 || shortDigits === 3);
  
//   if (hasLongOrMidWith3Digits || hasShortWith2Or3Digits) {
//     return true;
//   }

//   return false;
// }

// // 🔄 Process weight attribute with region-specific conversions
// function processWeightAttribute(attr: any, regionDetails: any[]) {
//   if (!attr?.value) return null;

//   const { numericValue, detectedUnit } = extractUnitFromValue(attr.value, attr.attributeName);
//   if (isNaN(numericValue)) return null;

//   let sourceUnit: string;
//   let valueInKg: number;

//   // Determine source unit based on detected unit or digit pattern
//   if (detectedUnit) {
//     sourceUnit = detectedUnit;
//     valueInKg = convertToKilograms(numericValue, detectedUnit);
//   } else if (shouldTreatAsGrams(attr.value, attr.attributeName)) {
//     // 4+ digits without unit = grams
//     sourceUnit = 'g';
//     valueInKg = convertToKilograms(numericValue, 'g');
//   } else {
//     // Use existing unit from database or default to kg
//     sourceUnit = attr.unit?.name === 'Pound' ? 'lb' : 'kg';
//     valueInKg = convertToKilograms(numericValue, sourceUnit);
//   }

//   // Determine target unit and value based on regions
//   const hasImperialRegion = regionDetails.some(region => region.system === "Imperial");
//   const hasMetricRegion = regionDetails.some(region => region.system === "Metric");

//   let targetUnit: string;
//   let targetValue: string;
//   let needsUpdate = false;

//   if (hasImperialRegion && !hasMetricRegion) {
//     // Only Imperial regions - convert to pounds
//     targetUnit = "Pound";
//     targetValue = convertToPounds(valueInKg).toFixed(2);

//     if (attr.unit?.name !== "Pound" || parseFloat(attr.value) !== parseFloat(targetValue)) {
//       needsUpdate = true;
//     }
//   } else {
//     // Metric regions (or mixed) - use kilograms
//     targetUnit = "Kilogram";
//     targetValue = valueInKg.toFixed(3);

//     if (attr.unit?.name !== "Kilogram" || parseFloat(attr.value) !== parseFloat(targetValue)) {
//       needsUpdate = true;
//     }
//   }

//   if (needsUpdate) {
//     attr.value = targetValue;
//     attr.unit = {
//       _id: unitMap[targetUnit],
//       name: targetUnit
//     };
//     return { updated: true };
//   } else {
//     return { updated: false };
//   }
// }

// // 🔄 Process dimension attribute and return region-specific values
// function processDimensionAttribute(attr: any, regionDetails: any[], categoryName: string, tabletDimensionsInfo?: { shouldUseMm: boolean }) {
//   if (!attr?.value) return null;

//   const { numericValue, detectedUnit } = extractUnitFromValue(attr.value, attr.attributeName);
//   if (isNaN(numericValue)) return null;

//   // Determine the source unit
//   let sourceUnit: string;

//   if (detectedUnit) {
//     // Unit is explicitly mentioned in value
//     sourceUnit = detectedUnit;
//   } else if (categoryName.toLowerCase() === "laptop" && shouldTreatAsMillimeters(attr.attributeName, attr.value, categoryName)) {
//     // Apply laptop-specific dimension rules (only for laptops)
//     sourceUnit = 'mm';
//   } else if (categoryName.toLowerCase() === "tablets" && tabletDimensionsInfo?.shouldUseMm) {
//     // Apply tablet-specific dimension rules (only for tablets)
//     sourceUnit = 'mm';
//   } else {
//     // Use existing unit from database or default to mm
//     sourceUnit = attr.unit?.name === 'Inch' ? 'in' : 'mm';
//   }

//   // Convert to standard millimeters first
//   const valueInMm = convertToMillimeters(numericValue, sourceUnit);

//   // Determine what the final unit should be based on regions
//   let targetUnit: string;
//   let targetValue: string;
//   let needsUpdate = false;

//   // Check if we have any Imperial regions
//   const hasImperialRegion = regionDetails.some(region => region.system === "Imperial");
//   const hasMetricRegion = regionDetails.some(region => region.system === "Metric");

//   if (hasImperialRegion && !hasMetricRegion) {
//     // Only Imperial regions - should be in inches
//     targetUnit = "Inch";
//     targetValue = convertToInches(valueInMm).toFixed(2);

//     // Check if current unit is already correct
//     if (attr.unit?.name !== "Inch" || parseFloat(attr.value) !== parseFloat(targetValue)) {
//       needsUpdate = true;
//     }
//   } else {
//     // Metric regions (or mixed) - should be in millimeters  
//     targetUnit = "Millimeter";
//     targetValue = valueInMm.toFixed(2);

//     // Check if current unit is already correct
//     if (attr.unit?.name !== "Millimeter" || parseFloat(attr.value) !== parseFloat(targetValue)) {
//       needsUpdate = true;
//     }
//   }

//   // Only update if needed
//   if (needsUpdate) {
//     // Update with the extracted numeric value in proper format
//     attr.value = targetValue;
//     attr.unit = {
//       _id: unitMap[targetUnit],
//       name: targetUnit
//     };
//     return { updated: true };
//   } else {
//     return { updated: false };
//   }
// }

// // --- Database connection ---
// async function connectToDatabase() {
//   try {
//     await mongoose.connect(process.env.DB as string, {
//       maxPoolSize: 50,        // Increased for better performance
//       serverSelectionTimeoutMS: 15000,
//       socketTimeoutMS: 120000,
//       bufferCommands: false
//     });
//     console.log('✅ Connected to MongoDB');
//   } catch (error) {
//     console.error('❌ Failed to connect to MongoDB:', error);
//   }
// }

// // --- Process chunk of products in parallel ---
// async function processChunk(products: any[]): Promise<any[]> {
//   const bulkOps: any[] = [];

//   for (const product of products) {
//     const regionIds = product.regions || [];
//     const category = product.category;

//     // Skip if no regions or category
//     if (!regionIds.length || !category) {
//       continue;
//     }

//     const regionDetails = regionIds.map((r: any) => ({
//       regionName: r.regionName,
//       system: regionSystemMap[r.regionName] || "Metric"
//     }));

//     const categoryName = category.categoryName;

//     // Only process laptops and tablets
//     if (!["laptop", "tablets"].includes(categoryName?.toLowerCase())) {
//       continue;
//     }

//     const attributes = product.attributes || [];
//     let hasUpdates = false;

//     // 🔍 First, find and process weight attributes
//     const weightAttrs = attributes.filter(attr => {
//       const name = attr.attributeName?.toLowerCase();
//       return name === "weight";
//     });

//     for (const weightAttr of weightAttrs) {
//       // Skip attributes without values or mixed values
//       if (!weightAttr.value || isMixedValue(weightAttr.value, weightAttr.attributeName)) {
//         continue;
//       }

//       const result = processWeightAttribute(weightAttr, regionDetails);
//       if (result?.updated) {
//         hasUpdates = true;
//       }
//     }

//     // 🔍 Then process dimension attributes
//     if (categoryName?.toLowerCase() === "laptop") {
//       // Find dimension attributes for laptops
//       const dimensionAttrs = attributes.filter(attr => {
//         const name = attr.attributeName?.toLowerCase();
//         return ["width", "depth", "height", "height(front)", "height(rear)"].includes(name);
//       });

//       // Process each dimension attribute with laptop logic
//       for (const attr of dimensionAttrs) {
//         // Skip attributes without values or mixed values
//         if (!attr.value || isMixedValue(attr.value, attr.attributeName)) {
//           continue;
//         }

//         const result = processDimensionAttribute(attr, regionDetails, categoryName);
//         if (result?.updated) {
//           hasUpdates = true;
//         }
//       }
//     } 
//     else if (categoryName?.toLowerCase() === "tablets") {
//       // Find tablet dimension attributes
//       const dimensionAttrs = attributes.filter(attr => {
//         const name = attr.attributeName?.toLowerCase();
//         return ["width", "depth", "height", "length"].includes(name);
//       });

//       if (dimensionAttrs.length > 0) {
//         // Classify dimensions into Long, Mid, Short
//         const { Long, Mid, Short } = classifyTabletDimensions(dimensionAttrs);
        
//         // Determine if tablet dimensions should be treated as millimeters
//         const shouldUseMm = shouldTabletDimensionsBeTreatedAsMillimeters(Long, Mid, Short);
//         const tabletInfo = { shouldUseMm };

//         // Process each dimension attribute with tablet logic
//         for (const attr of dimensionAttrs) {
//           // Skip attributes without values or mixed values
//           if (!attr.value || isMixedValue(attr.value, attr.attributeName)) {
//             continue;
//           }

//           const result = processDimensionAttribute(attr, regionDetails, categoryName, tabletInfo);
//           if (result?.updated) {
//             hasUpdates = true;
//           }
//         }
//       }
//     }

//     if (hasUpdates) {
//       bulkOps.push({
//         updateOne: {
//           filter: { _id: product._id },
//           update: {
//             $set: {
//               attributes: product.attributes,
//               updatedAt: new Date()
//             }
//           }
//         }
//       });
//     }
//   }

//   return bulkOps;
// }

// // --- Batch process products with parallel processing ---
// async function processBatch(skip: number, batchSize: number) {
//   const products = await ProductModel.find()
//     .skip(skip)
//     .limit(batchSize)
//     .populate('regions', 'regionName')
//     .populate('category', 'categoryName')
//     .lean(); // Added lean() for better performance

//   if (products.length === 0) return 0;

//   // Split products into parallel chunks
//   const PARALLEL_CHUNKS = 4;
//   const chunkSize = Math.ceil(products.length / PARALLEL_CHUNKS);
//   const chunks = [];
  
//   for (let i = 0; i < products.length; i += chunkSize) {
//     chunks.push(products.slice(i, i + chunkSize));
//   }

//   // Process chunks in parallel
//   const allBulkOpsArrays = await Promise.all(
//     chunks.map(chunk => processChunk(chunk))
//   );

//   // Flatten all bulk operations
//   const bulkOps = allBulkOpsArrays.flat();

//   // Execute bulk update with optimized options
//   if (bulkOps.length > 0) {
//     await ProductModel.bulkWrite(bulkOps, { 
//       ordered: false,  // Parallel execution
//       // upsert: false 
//     });
//     console.log(`✅ Batch completed: Updated ${bulkOps.length} products out of ${products.length} processed`);
//   }

//   return bulkOps.length;
// }

// // --- Main processing function ---
// async function fetchProducts() {
//   try {
//     // 🚀 PRODUCTION MODE: Process all products
//     const BATCH_SIZE = 1000;  // Increased for better performance
//     const TESTING_MODE = false;

//     const totalCount = TESTING_MODE ? 100 : await ProductModel.countDocuments();
//     console.log(`📊 Products to process: ${totalCount.toLocaleString()}`);

//     let processed = 0;
//     let skip = 0;

//     console.log('🚀 Starting processing...');
//     const startTime = Date.now();

//     while (skip < totalCount) {
//       const batchStartTime = Date.now();
//       console.log(`\n📍 Processing products ${(skip + 1).toLocaleString()}-${Math.min(skip + BATCH_SIZE, totalCount).toLocaleString()}`);

//       const batchProcessed = await processBatch(skip, BATCH_SIZE);
//       processed += batchProcessed;
//       skip += BATCH_SIZE;

//       const batchTime = Date.now() - batchStartTime;
//       const totalTime = Date.now() - startTime;
//       const avgTimePerBatch = totalTime / (skip / BATCH_SIZE);
//       const estimatedRemainingTime = (totalCount - skip) / BATCH_SIZE * avgTimePerBatch;

//       console.log(`📈 Progress: ${skip.toLocaleString()}/${totalCount.toLocaleString()} products checked, ${processed.toLocaleString()} updated`);
//       console.log(`⏱️  Batch time: ${(batchTime/1000).toFixed(1)}s | ETA: ${(estimatedRemainingTime/60000).toFixed(1)} minutes`);

//       // Break after first batch in testing mode
//       if (TESTING_MODE) break;
//     }

//     const totalTime = (Date.now() - startTime) / 1000;
//     console.log(`\n🎉 Processing completed! Total updated: ${processed.toLocaleString()} products in ${(totalTime/60).toFixed(1)} minutes`);

//   } catch (error) {
//     console.error('❌ Error fetching products:', error);
//   }
// }

// // --- Main runner ---
// async function main() {
//   console.log('🚀 Starting Unit Conversion Script - PRODUCTION MODE...');
//   console.log('📋 Rules Summary:');
//   console.log('   💻 LAPTOP: 3-digit width/depth → mm, 2-digit height → mm');
//   console.log('   📱 TABLET: Long/Mid with 3-digits + Short with 1-2 digits → all mm');
//   console.log('   ⚖️  WEIGHT: kg/kilogram → kg (Metric) or lb (Imperial)');
//   console.log('   ⚖️  WEIGHT: 4+ digits without unit → treat as grams, convert to kg/lb');
//   console.log('   ⚖️  WEIGHT: gm/gram → convert to kg (Metric) or lb (Imperial)');
//   console.log('   🔹 OTHER: No special rules, use database/explicit units');
//   console.log('   🚀 PERFORMANCE: 1000 batch size, 4 parallel chunks, optimized DB connection\n');

//   await connectToDatabase();
//   await loadUnits();
//   await fetchProducts();

//   await mongoose.disconnect();
//   console.log('🔌 Disconnected from MongoDB');
//   console.log('✅ Script completed successfully!');
// }

// // Handle process termination
// process.on('SIGINT', async () => {
//   console.log('\n⚠️ Received SIGINT, gracefully shutting down...');
//   await mongoose.disconnect();
//   process.exit(0);
// });

// main().catch(error => {
//   console.error('❌ Script failed:', error);
//   process.exit(1);
// });
// 2------------------------------------------------------- perfect

// import mongoose from 'mongoose';
// import * as dotenv from 'dotenv';

// import { Product, ProductSchema } from '../src/products/products.schema';
// import { Region, RegionSchema } from '../src/regions/regions.schema';
// import { Category, CategorySchema } from '../src/categories/categories.schema';
// import { Unit, UnitSchema } from '../src/units/units.schema';

// dotenv.config();

// const ProductModel = mongoose.model(Product.name, ProductSchema, 'products');
// const RegionModel = mongoose.model(Region.name, RegionSchema, 'regions');
// const CategoryModel = mongoose.model(Category.name, CategorySchema, 'categories');
// const UnitModel = mongoose.model(Unit.name, UnitSchema, 'units');

// // 🌍 Region to Measurement System mapping - Only US is Imperial
// const regionSystemMap: Record<string, string> = {
//   "United States": "Imperial",
//   "United Kingdom": "Metric",
//   "Canada": "Metric",
//   "Europe": "Metric",
//   "Australia & New Zealand": "Metric",
//   "ANZ": "Metric",
//   "Asia-Pacific": "Metric",
//   "Neutral": "Metric"
// };

// // 🗂️ Unit map (name -> ObjectId)
// let unitMap: Record<string, mongoose.Types.ObjectId> = {};

// // 📥 Load units from DB
// async function loadUnits() {
//   const units = await UnitModel.find({ 
//     name: { $in: ["Inch", "Millimeter", "Kilogram", "Pound"] } 
//   }).select("_id name");
  
//   units.forEach(u => {
//     unitMap[u.name] = u._id;
//   });
//   console.log("✅ Units loaded:", unitMap);
// }

// // 🚨 Helper: Check if value is mixed/messy and should be skipped
// function isMixedValue(value: string, attributeName: string): boolean {
//   // Check if value exists and is not null/undefined
//   if (!value || value === null || value === undefined) {
//     return true; // Skip null/undefined values
//   }

//   const cleanValue = value.toString().trim();
//   const lowerValue = cleanValue.toLowerCase();

//   // Count how many dimension keywords appear in the value
//   const dimensionKeywords = ['width', 'height', 'depth', 'length', 'weight'];
//   const foundKeywords = dimensionKeywords.filter(keyword => 
//     lowerValue.includes(keyword + ':') || lowerValue.includes(keyword + ' ')
//   );

//   // If more than one dimension keyword found, it's a mixed value
//   if (foundKeywords.length > 1) {
//     return true;
//   }

//   // Additional check: if value is unusually long (>50 chars) and contains multiple numbers
//   if (cleanValue.length > 50) {
//     const numbers = cleanValue.match(/\d+\.?\d*/g) || [];
//     if (numbers.length > 2) {
//       return true;
//     }
//   }

//   return false;
// }

// // 🔍 Helper: Extract unit from value string with smart attribute-specific parsing (updated for weight)
// function extractUnitFromValue(value: string, attributeName?: string): { numericValue: number; detectedUnit: string | null } {
//   const cleanValue = value.toString().trim();
//   const lowerValue = cleanValue.toLowerCase();
//   const lowerAttrName = attributeName?.toLowerCase() || "";

//   // 🎯 Smart extraction for mixed values (e.g., "Width: 14.11 in. Height: 0.67 in.")
//   if (attributeName && lowerValue.includes(lowerAttrName.replace(/\s+/g, '').replace(/[()]/g, '') + ":")) {
//     // Create flexible pattern that handles spaces and parentheses
//     const normalizedAttrName = lowerAttrName.replace(/[()]/g, '\\$&').replace(/\s+/g, '\\s*');
    
//     const patterns = [
//       // Dimension patterns
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*in\\.?`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*inch`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*mm`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*millimeter`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*cm`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*centimeter`, 'i'),
//       // Weight patterns
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*kg`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*kilogram`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*gm`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*gram`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*lb`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*pound`, 'i'),
//     ];

//     for (const pattern of patterns) {
//       const match = cleanValue.match(pattern);
//       if (match) {
//         const numericValue = parseFloat(match[1]);
//         let detectedUnit = null;
        
//         if (pattern.source.includes('in')) detectedUnit = 'in';
//         else if (pattern.source.includes('mm')) detectedUnit = 'mm';
//         else if (pattern.source.includes('cm')) detectedUnit = 'cm';
//         else if (pattern.source.includes('kg') || pattern.source.includes('kilogram')) detectedUnit = 'kg';
//         else if (pattern.source.includes('gm') || pattern.source.includes('gram')) detectedUnit = 'g';
//         else if (pattern.source.includes('lb') || pattern.source.includes('pound')) detectedUnit = 'lb';
        
//         return { numericValue, detectedUnit };
//       }
//     }
//   }

//   // 📝 Default parsing (existing logic + weight units)
//   // Weight units
//   if (lowerValue.includes('kg') || lowerValue.includes('kilogram')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'kg' };
//   }

//   if (lowerValue.includes('gm') || lowerValue.includes('gram')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'g' };
//   }

//   if (lowerValue.includes('lb') || lowerValue.includes('pound')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'lb' };
//   }

//   // Dimension units
//   if (lowerValue.includes('mm') || lowerValue.includes('millimeter')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'mm' };
//   }

//   if (lowerValue.includes('cm') || lowerValue.includes('centimeter')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'cm' };
//   }

//   if (lowerValue.includes('in') || lowerValue.includes('inch')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'in' };
//   }

//   // No unit detected, just numeric value
//   const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//   return { numericValue: numeric, detectedUnit: null };
// }

// // 📏 Helper: convert values between dimension units
// function convertToMillimeters(value: number, fromUnit: string): number {
//   switch (fromUnit) {
//     case 'mm': return value;
//     case 'cm': return value * 10;
//     case 'in': return value * 25.4;
//     default: return value;
//   }
// }

// function convertToInches(valueInMm: number): number {
//   return valueInMm / 25.4;
// }

// // ⚖️ Helper: convert values between weight units
// function convertToKilograms(value: number, fromUnit: string): number {
//   switch (fromUnit) {
//     case 'kg': return value;
//     case 'g': return value / 1000;
//     case 'lb': return value * 0.453592;
//     default: return value;
//   }
// }

// function convertToPounds(valueInKg: number): number {
//   return valueInKg / 0.453592;
// }

// // 📏 Helper: count digits before decimal with smart parsing
// function countWholeDigits(value: string, attributeName?: string): number {
//   const { numericValue } = extractUnitFromValue(value, attributeName);
//   if (isNaN(numericValue)) return 0;

//   const wholeNumber = Math.floor(Math.abs(numericValue));
//   return wholeNumber.toString().length;
// }

// // 📏 Helper: determine if dimension value should be treated as millimeters based on laptop rules ONLY
// function shouldTreatAsMillimeters(attributeName: string, value: string, categoryName: string): boolean {
//   const wholeDigits = countWholeDigits(value, attributeName);
//   const lowerAttrName = attributeName.toLowerCase();
//   const lowerCategoryName = categoryName.toLowerCase();

//   // ⚠️ LAPTOP-ONLY RULES: Apply dimension detection rules ONLY for laptops
//   if (lowerCategoryName === "laptop") {
//     if (lowerAttrName === "width" || lowerAttrName === "depth") {
//       return wholeDigits === 3; // 312mm pattern
//     }

//     // 🔧 FIXED: Include all height variations with spaces
//     if (lowerAttrName === "height" || 
//         lowerAttrName === "height (front)" || 
//         lowerAttrName === "height (rear)") {
//       return wholeDigits === 2; // 19mm pattern
//     }
//   }

//   // For tablets or any other category, do not apply laptop-specific rules
//   return false;
// }

// // ⚖️ Helper: determine if weight value should be treated as grams (4+ digits)
// function shouldTreatAsGrams(value: string, attributeName: string): boolean {
//   const { numericValue } = extractUnitFromValue(value, attributeName);
//   if (isNaN(numericValue)) return false;

//   const wholeDigits = Math.floor(Math.abs(numericValue)).toString().length;
  
//   // If 4+ digits and no explicit unit detected, treat as grams
//   return wholeDigits >= 4;
// }

// // 🏷️ Helper: classify tablet dimensions into Long, Mid, Short
// function classifyTabletDimensions(attributes: any[]): { Long: any | null, Mid: any | null, Short: any | null } {
//   const dimensionAttrs = attributes.filter(attr => {
//     const name = attr.attributeName?.toLowerCase();
//     return ["width", "depth", "height", "length"].includes(name);
//   });

//   if (dimensionAttrs.length === 0) {
//     return { Long: null, Mid: null, Short: null };
//   }

//   // Extract numeric values and sort by value (using smart parsing)
//   const dimensionsWithValues = dimensionAttrs
//     .map(attr => {
//       const { numericValue } = extractUnitFromValue(attr.value || "0", attr.attributeName);
//       return { attr, numericValue };
//     })
//     .filter(d => !isNaN(d.numericValue))
//     .sort((a, b) => b.numericValue - a.numericValue); // Sort descending

//   // Assign Long, Mid, Short based on sorted values
//   const result = { Long: null, Mid: null, Short: null };
  
//   if (dimensionsWithValues.length >= 1) result.Long = dimensionsWithValues[0].attr;
//   if (dimensionsWithValues.length >= 2) result.Mid = dimensionsWithValues[1].attr;
//   if (dimensionsWithValues.length >= 3) result.Short = dimensionsWithValues[2].attr;

//   return result;
// }

// // 📱 Helper: determine if tablet dimensions should be treated as millimeters
// function shouldTabletDimensionsBeTreatedAsMillimeters(Long: any, Mid: any, Short: any): boolean {
//   // Check if we have the required dimensions
//   const longDigits = Long ? countWholeDigits(Long.value, Long.attributeName) : 0;
//   const midDigits = Mid ? countWholeDigits(Mid.value, Mid.attributeName) : 0;
//   const shortDigits = Short ? countWholeDigits(Short.value, Short.attributeName) : 0;

//   // Rule 1: All three dimensions present
//   if (Long && Mid && Short) {
//     if ((longDigits === 3) && (midDigits === 3) && (shortDigits === 2)) {
//       return true;
//     }
//   }

//   // Rule 2: Some dimensions present  
//   if (Long && Mid && Short) {
//     // Already handled in Rule 1
//   } else if ((Long && Mid) || (Long && Short) || (Mid && Short)) {
//     const hasLongOrMidWith3Digits = (Long && longDigits === 3) || (Mid && midDigits === 3);
//     const hasShortWith1Or2Digits = Short && (shortDigits === 1 || shortDigits === 2);
    
//     if (hasLongOrMidWith3Digits && hasShortWith1Or2Digits) {
//       return true;
//     }
//   }

//   // Rule 3: Any single dimension matches pattern
//   const hasLongOrMidWith3Digits = (Long && longDigits === 3) || (Mid && midDigits === 3);
//   const hasShortWith2Or3Digits = Short && (shortDigits === 2 || shortDigits === 3);
  
//   if (hasLongOrMidWith3Digits || hasShortWith2Or3Digits) {
//     return true;
//   }

//   return false;
// }

// // 🔄 Process weight attribute with region-specific conversions (improved)
// function processWeightAttribute(attr: any, regionDetails: any[]) {
//   if (!attr?.value) return null;

//   const { numericValue, detectedUnit } = extractUnitFromValue(attr.value, attr.attributeName);
//   if (isNaN(numericValue)) return null;

//   let sourceUnit: string;
//   let valueInKg: number;

//   // 🔧 IMPROVED: Better unit detection logic
//   if (detectedUnit) {
//     // Unit is explicitly mentioned in value (e.g., "995g", "2.5 kg")
//     sourceUnit = detectedUnit;
//     valueInKg = convertToKilograms(numericValue, detectedUnit);
//   } else if (shouldTreatAsGrams(attr.value, attr.attributeName)) {
//     // Smart gram detection (995 -> treat as grams)
//     sourceUnit = 'g';
//     valueInKg = convertToKilograms(numericValue, 'g');
//   } else {
//     // 🚨 CRITICAL FIX: Don't blindly trust database unit for ambiguous values
//     const currentUnit = attr.unit?.name;
    
//     // If current value seems wrong for the unit, apply smart detection
//     if (currentUnit === 'Kilogram' && numericValue >= 50 && numericValue <= 999) {
//       // Values like 995 with Kilogram unit are likely wrong (should be grams)
//       console.log(`⚠️ Suspicious weight detected: ${numericValue} ${currentUnit} -> treating as grams`);
//       sourceUnit = 'g';
//       valueInKg = convertToKilograms(numericValue, 'g');
//     } else {
//       // Use existing unit from database
//       sourceUnit = currentUnit === 'Pound' ? 'lb' : 'kg';
//       valueInKg = convertToKilograms(numericValue, sourceUnit);
//     }
//   }

//   // Determine target unit and value based on regions
//   const hasImperialRegion = regionDetails.some(region => region.system === "Imperial");
//   const hasMetricRegion = regionDetails.some(region => region.system === "Metric");

//   let targetUnit: string;
//   let targetValue: string;
//   let needsUpdate = false;

//   if (hasImperialRegion && !hasMetricRegion) {
//     // Only Imperial regions - convert to pounds
//     targetUnit = "Pound";
//     targetValue = convertToPounds(valueInKg).toFixed(2);

//     if (attr.unit?.name !== "Pound" || Math.abs(parseFloat(attr.value) - parseFloat(targetValue)) > 0.01) {
//       needsUpdate = true;
//     }
//   } else {
//     // Metric regions (or mixed) - use kilograms
//     targetUnit = "Kilogram";
//     targetValue = valueInKg.toFixed(3);

//     if (attr.unit?.name !== "Kilogram" || Math.abs(parseFloat(attr.value) - parseFloat(targetValue)) > 0.001) {
//       needsUpdate = true;
//     }
//   }

//   if (needsUpdate) {
//     attr.value = targetValue;
//     attr.unit = {
//       _id: unitMap[targetUnit],
//       name: targetUnit
//     };
//     return { updated: true, oldValue: numericValue, newValue: targetValue, reason: `${sourceUnit} -> ${targetUnit}` };
//   } else {
//     return { updated: false };
//   }
// }

// // 🔄 Process dimension attribute and return region-specific values
// function processDimensionAttribute(attr: any, regionDetails: any[], categoryName: string, tabletDimensionsInfo?: { shouldUseMm: boolean }) {
//   if (!attr?.value) return null;

//   const { numericValue, detectedUnit } = extractUnitFromValue(attr.value, attr.attributeName);
//   if (isNaN(numericValue)) return null;

//   // Determine the source unit
//   let sourceUnit: string;

//   if (detectedUnit) {
//     // Unit is explicitly mentioned in value
//     sourceUnit = detectedUnit;
//   } else if (categoryName.toLowerCase() === "laptop" && shouldTreatAsMillimeters(attr.attributeName, attr.value, categoryName)) {
//     // Apply laptop-specific dimension rules (only for laptops)
//     sourceUnit = 'mm';
//   } else if (categoryName.toLowerCase() === "tablets" && tabletDimensionsInfo?.shouldUseMm) {
//     // Apply tablet-specific dimension rules (only for tablets)
//     sourceUnit = 'mm';
//   } else {
//     // Use existing unit from database or default to mm
//     sourceUnit = attr.unit?.name === 'Inch' ? 'in' : 'mm';
//   }

//   // Convert to standard millimeters first
//   const valueInMm = convertToMillimeters(numericValue, sourceUnit);

//   // Determine what the final unit should be based on regions
//   let targetUnit: string;
//   let targetValue: string;
//   let needsUpdate = false;

//   // Check if we have any Imperial regions
//   const hasImperialRegion = regionDetails.some(region => region.system === "Imperial");
//   const hasMetricRegion = regionDetails.some(region => region.system === "Metric");

//   if (hasImperialRegion && !hasMetricRegion) {
//     // Only Imperial regions - should be in inches
//     targetUnit = "Inch";
//     targetValue = convertToInches(valueInMm).toFixed(2);

//     // Check if current unit is already correct
//     if (attr.unit?.name !== "Inch" || parseFloat(attr.value) !== parseFloat(targetValue)) {
//       needsUpdate = true;
//     }
//   } else {
//     // Metric regions (or mixed) - should be in millimeters  
//     targetUnit = "Millimeter";
//     targetValue = valueInMm.toFixed(2);

//     // Check if current unit is already correct
//     if (attr.unit?.name !== "Millimeter" || parseFloat(attr.value) !== parseFloat(targetValue)) {
//       needsUpdate = true;
//     }
//   }

//   // Only update if needed
//   if (needsUpdate) {
//     // Update with the extracted numeric value in proper format
//     attr.value = targetValue;
//     attr.unit = {
//       _id: unitMap[targetUnit],
//       name: targetUnit
//     };
//     return { updated: true };
//   } else {
//     return { updated: false };
//   }
// }

// // --- Database connection ---
// async function connectToDatabase() {
//   try {
//     await mongoose.connect(process.env.DB as string, {
//       maxPoolSize: 50,        // Increased for better performance
//       serverSelectionTimeoutMS: 15000,
//       socketTimeoutMS: 120000,
//       bufferCommands: false
//     });
//     console.log('✅ Connected to MongoDB');
//   } catch (error) {
//     console.error('❌ Failed to connect to MongoDB:', error);
//   }
// }

// // --- Process chunk of products in parallel ---
// async function processChunk(products: any[]): Promise<any[]> {
//   const bulkOps: any[] = [];

//   for (const product of products) {
//     const regionIds = product.regions || [];
//     const category = product.category;

//     // Skip if no regions or category
//     if (!regionIds.length || !category) {
//       continue;
//     }

//     const regionDetails = regionIds.map((r: any) => ({
//       regionName: r.regionName,
//       system: regionSystemMap[r.regionName] || "Metric"
//     }));

//     const categoryName = category.categoryName;

//     // Only process laptops and tablets
//     if (!["laptop", "tablets"].includes(categoryName?.toLowerCase())) {
//       continue;
//     }

//     const attributes = product.attributes || [];
//     let hasUpdates = false;

//     // 🔍 First, find and process weight attributes
//     const weightAttrs = attributes.filter(attr => {
//       const name = attr.attributeName?.toLowerCase();
//       return name === "weight";
//     });

//     for (const weightAttr of weightAttrs) {
//       // Skip attributes without values or mixed values
//       if (!weightAttr.value || isMixedValue(weightAttr.value, weightAttr.attributeName)) {
//         continue;
//       }

//       const result = processWeightAttribute(weightAttr, regionDetails);
//       if (result?.updated) {
//         hasUpdates = true;
//       }
//     }

//     // 🔍 Then process dimension attributes
//     if (categoryName?.toLowerCase() === "laptop") {
//       // 🔧 FIXED: Include Height (front) and Height (rear) with spaces
//       const dimensionAttrs = attributes.filter(attr => {
//         const name = attr.attributeName?.toLowerCase();
//         return ["width", "depth", "height", "height (front)", "height (rear)"].includes(name);
//       });

//       // Process each dimension attribute with laptop logic
//       for (const attr of dimensionAttrs) {
//         // Skip attributes without values or mixed values
//         if (!attr.value || isMixedValue(attr.value, attr.attributeName)) {
//           continue;
//         }

//         const result = processDimensionAttribute(attr, regionDetails, categoryName);
//         if (result?.updated) {
//           hasUpdates = true;
//         }
//       }
//     } 
//     else if (categoryName?.toLowerCase() === "tablets") {
//       // 🔧 FIXED: Also include Height (front) and Height (rear) for tablets
//       const dimensionAttrs = attributes.filter(attr => {
//         const name = attr.attributeName?.toLowerCase();
//         return ["width", "depth", "height", "height (front)", "height (rear)", "length"].includes(name);
//       });

//       if (dimensionAttrs.length > 0) {
//         // Classify dimensions into Long, Mid, Short
//         const { Long, Mid, Short } = classifyTabletDimensions(dimensionAttrs);
        
//         // Determine if tablet dimensions should be treated as millimeters
//         const shouldUseMm = shouldTabletDimensionsBeTreatedAsMillimeters(Long, Mid, Short);
//         const tabletInfo = { shouldUseMm };

//         // Process each dimension attribute with tablet logic
//         for (const attr of dimensionAttrs) {
//           // Skip attributes without values or mixed values
//           if (!attr.value || isMixedValue(attr.value, attr.attributeName)) {
//             continue;
//           }

//           const result = processDimensionAttribute(attr, regionDetails, categoryName, tabletInfo);
//           if (result?.updated) {
//             hasUpdates = true;
//           }
//         }
//       }
//     }

//     if (hasUpdates) {
//       bulkOps.push({
//         updateOne: {
//           filter: { _id: product._id },
//           update: {
//             $set: {
//               attributes: product.attributes,
//               updatedAt: new Date()
//             }
//           }
//         }
//       });
//     }
//   }

//   return bulkOps;
// }

// // --- Batch process products with parallel processing ---
// async function processBatch(skip: number, batchSize: number) {
//   const products = await ProductModel.find()
//     .skip(skip)
//     .limit(batchSize)
//     .populate('regions', 'regionName')
//     .populate('category', 'categoryName')
//     .lean(); // Added lean() for better performance

//   if (products.length === 0) return 0;

//   // Split products into parallel chunks
//   const PARALLEL_CHUNKS = 4;
//   const chunkSize = Math.ceil(products.length / PARALLEL_CHUNKS);
//   const chunks = [];
  
//   for (let i = 0; i < products.length; i += chunkSize) {
//     chunks.push(products.slice(i, i + chunkSize));
//   }

//   // Process chunks in parallel
//   const allBulkOpsArrays = await Promise.all(
//     chunks.map(chunk => processChunk(chunk))
//   );

//   // Flatten all bulk operations
//   const bulkOps = allBulkOpsArrays.flat();

//   // Execute bulk update with optimized options
//   if (bulkOps.length > 0) {
//     await ProductModel.bulkWrite(bulkOps, { 
//       ordered: false,  // Parallel execution
//       // upsert: false 
//     });
//     console.log(`✅ Batch completed: Updated ${bulkOps.length} products out of ${products.length} processed`);
//   }

//   return bulkOps.length;
// }

// // --- Main processing function ---
// async function fetchProducts() {
//   try {
//     // 🚀 PRODUCTION MODE: Process all products
//     const BATCH_SIZE = 1000;  // Increased for better performance
//     const TESTING_MODE = false;

//     const totalCount = TESTING_MODE ? 100 : await ProductModel.countDocuments();
//     console.log(`📊 Products to process: ${totalCount.toLocaleString()}`);

//     let processed = 0;
//     let skip = 0;

//     console.log('🚀 Starting processing...');
//     const startTime = Date.now();

//     while (skip < totalCount) {
//       const batchStartTime = Date.now();
//       console.log(`\n📍 Processing products ${(skip + 1).toLocaleString()}-${Math.min(skip + BATCH_SIZE, totalCount).toLocaleString()}`);

//       const batchProcessed = await processBatch(skip, BATCH_SIZE);
//       processed += batchProcessed;
//       skip += BATCH_SIZE;

//       const batchTime = Date.now() - batchStartTime;
//       const totalTime = Date.now() - startTime;
//       const avgTimePerBatch = totalTime / (skip / BATCH_SIZE);
//       const estimatedRemainingTime = (totalCount - skip) / BATCH_SIZE * avgTimePerBatch;

//       console.log(`📈 Progress: ${skip.toLocaleString()}/${totalCount.toLocaleString()} products checked, ${processed.toLocaleString()} updated`);
//       console.log(`⏱️  Batch time: ${(batchTime/1000).toFixed(1)}s | ETA: ${(estimatedRemainingTime/60000).toFixed(1)} minutes`);

//       // Break after first batch in testing mode
//       if (TESTING_MODE) break;
//     }

//     const totalTime = (Date.now() - startTime) / 1000;
//     console.log(`\n🎉 Processing completed! Total updated: ${processed.toLocaleString()} products in ${(totalTime/60).toFixed(1)} minutes`);

//   } catch (error) {
//     console.error('❌ Error fetching products:', error);
//   }
// }

// // --- Main runner ---
// async function main() {
//   console.log('🚀 Starting Unit Conversion Script - PRODUCTION MODE...');
//   console.log('📋 Rules Summary:');
//   console.log('   💻 LAPTOP: 3-digit width/depth → mm, 2-digit height/height (front)/height (rear) → mm');
//   console.log('   📱 TABLET: Long/Mid with 3-digits + Short with 1-2 digits → all mm');
//   console.log('   📱 TABLET: Now includes Height (front) and Height (rear) attributes');
//   console.log('   ⚖️  WEIGHT: 3-digit AND 4+ digit values → treat as grams, convert to kg/lb');
//   console.log('   ⚖️  WEIGHT: kg/kilogram → kg (Metric) or lb (Imperial)');
//   console.log('   ⚖️  WEIGHT: gm/gram → convert to kg (Metric) or lb (Imperial)');
//   console.log('   🔹 OTHER: No special rules, use database/explicit units');
//   console.log('   🔧 FIXED: Height (front) and Height (rear) now properly recognized');
//   console.log('   🚀 PERFORMANCE: 1000 batch size, 4 parallel chunks, optimized DB connection\n');

//   await connectToDatabase();
//   await loadUnits();
//   await fetchProducts();

//   await mongoose.disconnect();
//   console.log('🔌 Disconnected from MongoDB');
//   console.log('✅ Script completed successfully!');
// }

// // Handle process termination
// process.on('SIGINT', async () => {
//   console.log('\n⚠️ Received SIGINT, gracefully shutting down...');
//   await mongoose.disconnect();
//   process.exit(0);
// });

// main().catch(error => {
//   console.error('❌ Script failed:', error);
//   process.exit(1);
// });


// 3--------------------------------------------------Testing

// import mongoose from 'mongoose';
// import * as dotenv from 'dotenv';

// import { Product, ProductSchema } from '../src/products/products.schema';
// import { Region, RegionSchema } from '../src/regions/regions.schema';
// import { Category, CategorySchema } from '../src/categories/categories.schema';
// import { Unit, UnitSchema } from '../src/units/units.schema';

// dotenv.config();

// const ProductModel = mongoose.model(Product.name, ProductSchema, 'products');
// const RegionModel = mongoose.model(Region.name, RegionSchema, 'regions');
// const CategoryModel = mongoose.model(Category.name, CategorySchema, 'categories');
// const UnitModel = mongoose.model(Unit.name, UnitSchema, 'units');

// // 🧪 TESTING CONFIGURATION
// const TESTING_CONFIG = {
//   ENABLE_TESTING: true, // Set to true for testing specific products
//   TEST_PRODUCT_IDS: [
//     // Add your specific product ObjectIds here for testing
//     "675ada08da15665c090ef24f", // Example ObjectId - replace with actual
//     "67566ccb6c6cf33b521c70f0", // Example ObjectId - replace with actual
//     "67335a49e28a16a1a44284fd",
//     "675674e2e9d6bb55ae8b79cd"
//   ],
//   // OR test by product names (if you know the names)
//   TEST_PRODUCT_NAMES: [
//     // "MacBook Pro 13-inch",
//     // "iPad Air",
//   ],
//   // OR test by category
//   TEST_BY_CATEGORY: {
//     ENABLED: false,
//     CATEGORY_NAME: "laptop", // "laptop" or "tablets"
//     LIMIT: 2 // How many products to test from this category
//   }
// };

// // 🌍 Region to Measurement System mapping - Only US is Imperial
// const regionSystemMap: Record<string, string> = {
//   "United States": "Imperial",
//   "United Kingdom": "Metric",
//   "Canada": "Metric",
//   "Europe": "Metric",
//   "Australia & New Zealand": "Metric",
//   "ANZ": "Metric",
//   "Asia-Pacific": "Metric",
//   "Neutral": "Metric"
// };

// // 🗂️ Unit map (name -> ObjectId)
// let unitMap: Record<string, mongoose.Types.ObjectId> = {};

// // 📥 Load units from DB
// async function loadUnits() {
//   const units = await UnitModel.find({ 
//     name: { $in: ["Inch", "Millimeter", "Kilogram", "Pound"] } 
//   }).select("_id name");
  
//   units.forEach(u => {
//     unitMap[u.name] = u._id;
//   });
//   console.log("✅ Units loaded:", unitMap);
// }

// // 🧪 Helper: Get test products based on configuration
// async function getTestProducts() {
//   let query: any = {};
  
//   if (TESTING_CONFIG.TEST_PRODUCT_IDS.length > 0) {
//     // Test specific product IDs
//     const validIds = TESTING_CONFIG.TEST_PRODUCT_IDS.filter(id => mongoose.Types.ObjectId.isValid(id));
//     if (validIds.length > 0) {
//       query._id = { $in: validIds.map(id => new mongoose.Types.ObjectId(id)) };
//       console.log(`🧪 Testing specific product IDs: ${validIds.length} products`);
//     }
//   }
//   // } else if (TESTING_CONFIG.TEST_PRODUCT_NAMES.length > 0) {
//   //   // Test by product names
//   //   query.productName = { $in: TESTING_CONFIG.TEST_PRODUCT_NAMES };
//   //   console.log(`🧪 Testing products by names: ${TESTING_CONFIG.TEST_PRODUCT_NAMES.join(', ')}`);
//   // } 
//   // else if (TESTING_CONFIG.TEST_BY_CATEGORY.ENABLED) {
//   //   // Test by category
//   //   const category = await CategoryModel.findOne({ 
//   //     categoryName: { $regex: new RegExp(TESTING_CONFIG.TEST_BY_CATEGORY.CATEGORY_NAME, 'i') }
//   //   });
    
//   //   if (category) {
//   //     query.category = category._id;
//   //     console.log(`🧪 Testing ${TESTING_CONFIG.TEST_BY_CATEGORY.LIMIT} products from category: ${TESTING_CONFIG.TEST_BY_CATEGORY.CATEGORY_NAME}`);
//   //   }
//   // }

//   const products = await ProductModel.find(query)
//     .limit(TESTING_CONFIG.TEST_BY_CATEGORY.ENABLED ? TESTING_CONFIG.TEST_BY_CATEGORY.LIMIT : 100)
//     .populate('regions', 'regionName')
//     .populate('category', 'categoryName')
//     .lean();

//   console.log(`📊 Found ${products.length} test products`);
  
//   // 🔍 Display product details for verification
//   products.forEach((product, index) => {
//     console.log(`\n${index + 1}. Product: ${product.productName || 'Unnamed'}`);
//     console.log(`   ID: ${product._id}`);
//     console.log(`   Category: ${product.category?.categoryName || 'No category'}`);
//     console.log(`   Regions: ${product.regions?.map((r: any) => r.regionName).join(', ') || 'No regions'}`);
    
//     // Show relevant attributes
//     const relevantAttrs = product.attributes?.filter((attr: any) => {
//       const name = attr.attributeName?.toLowerCase() || '';
//       return ['width', 'height', 'depth', 'weight', 'height (front)', 'height (rear)', 'length'].includes(name);
//     }) || [];
    
//     if (relevantAttrs.length > 0) {
//       console.log(`   Relevant Attributes:`);
//       relevantAttrs.forEach((attr: any) => {
//         console.log(`     - ${attr.attributeName}: ${attr.value} ${attr.unit?.name || 'No unit'}`);
//       });
//     }
//   });

//   return products;
// }

// // 🚨 Helper: Check if value is mixed/messy and should be skipped
// function isMixedValue(value: string, attributeName: string): boolean {
//   if (!value || value === null || value === undefined) {
//     return true;
//   }

//   const cleanValue = value.toString().trim();
//   const lowerValue = cleanValue.toLowerCase();

//   const dimensionKeywords = ['width', 'height', 'depth', 'length', 'weight'];
//   const foundKeywords = dimensionKeywords.filter(keyword => 
//     lowerValue.includes(keyword + ':') || lowerValue.includes(keyword + ' ')
//   );

//   if (foundKeywords.length > 1) {
//     return true;
//   }

//   if (cleanValue.length > 50) {
//     const numbers = cleanValue.match(/\d+\.?\d*/g) || [];
//     if (numbers.length > 2) {
//       return true;
//     }
//   }

//   return false;
// }

// // 🔍 Helper: Extract unit from value string with smart attribute-specific parsing
// function extractUnitFromValue(value: string, attributeName?: string): { numericValue: number; detectedUnit: string | null } {
//   const cleanValue = value.toString().trim();
//   const lowerValue = cleanValue.toLowerCase();
//   const lowerAttrName = attributeName?.toLowerCase() || "";

//   if (attributeName && lowerValue.includes(lowerAttrName.replace(/\s+/g, '').replace(/[()]/g, '') + ":")) {
//     const normalizedAttrName = lowerAttrName.replace(/[()]/g, '\\$&').replace(/\s+/g, '\\s*');
    
//     const patterns = [
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*in\\.?`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*inch`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*mm`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*millimeter`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*cm`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*centimeter`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*kg`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*kilogram`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*gm`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*gram`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*lb`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*pound`, 'i'),
//     ];

//     for (const pattern of patterns) {
//       const match = cleanValue.match(pattern);
//       if (match) {
//         const numericValue = parseFloat(match[1]);
//         let detectedUnit = null;
        
//         if (pattern.source.includes('in')) detectedUnit = 'in';
//         else if (pattern.source.includes('mm')) detectedUnit = 'mm';
//         else if (pattern.source.includes('cm')) detectedUnit = 'cm';
//         else if (pattern.source.includes('kg') || pattern.source.includes('kilogram')) detectedUnit = 'kg';
//         else if (pattern.source.includes('gm') || pattern.source.includes('gram')) detectedUnit = 'g';
//         else if (pattern.source.includes('lb') || pattern.source.includes('pound')) detectedUnit = 'lb';
        
//         return { numericValue, detectedUnit };
//       }
//     }
//   }

//   // Weight units
//   if (lowerValue.includes('kg') || lowerValue.includes('kilogram')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'kg' };
//   }

//   if (lowerValue.includes('gm') || lowerValue.includes('gram')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'g' };
//   }

//   if (lowerValue.includes('lb') || lowerValue.includes('pound')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'lb' };
//   }

//   // Dimension units
//   if (lowerValue.includes('mm') || lowerValue.includes('millimeter')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'mm' };
//   }

//   if (lowerValue.includes('cm') || lowerValue.includes('centimeter')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'cm' };
//   }

//   if (lowerValue.includes('in') || lowerValue.includes('inch')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'in' };
//   }

//   const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//   return { numericValue: numeric, detectedUnit: null };
// }

// // 📏 Helper: convert values between dimension units
// function convertToMillimeters(value: number, fromUnit: string): number {
//   switch (fromUnit) {
//     case 'mm': return value;
//     case 'cm': return value * 10;
//     case 'in': return value * 25.4;
//     default: return value;
//   }
// }

// function convertToInches(valueInMm: number): number {
//   return valueInMm / 25.4;
// }

// // ⚖️ Helper: convert values between weight units
// function convertToKilograms(value: number, fromUnit: string): number {
//   switch (fromUnit) {
//     case 'kg': return value;
//     case 'g': return value / 1000;
//     case 'lb': return value * 0.453592;
//     default: return value;
//   }
// }

// function convertToPounds(valueInKg: number): number {
//   return valueInKg / 0.453592;
// }

// // 📏 Helper: count digits before decimal with smart parsing
// function countWholeDigits(value: string, attributeName?: string): number {
//   const { numericValue } = extractUnitFromValue(value, attributeName);
//   if (isNaN(numericValue)) return 0;

//   const wholeNumber = Math.floor(Math.abs(numericValue));
//   return wholeNumber.toString().length;
// }

// // 📏 Helper: determine if dimension value should be treated as millimeters based on laptop rules ONLY
// function shouldTreatAsMillimeters(attributeName: string, value: string, categoryName: string): boolean {
//   const wholeDigits = countWholeDigits(value, attributeName);
//   const lowerAttrName = attributeName.toLowerCase();
//   const lowerCategoryName = categoryName.toLowerCase();

//   if (lowerCategoryName === "laptop") {
//     if (lowerAttrName === "width" || lowerAttrName === "depth") {
//       return wholeDigits === 3;
//     }

//     if (lowerAttrName === "height" || 
//         lowerAttrName === "height (front)" || 
//         lowerAttrName === "height (rear)") {
//       return wholeDigits === 2;
//     }
//   }

//   return false;
// }

// // ⚖️ Helper: determine if weight value should be treated as grams (4+ digits)
// function shouldTreatAsGrams(value: string, attributeName: string): boolean {
//   const { numericValue } = extractUnitFromValue(value, attributeName);
//   if (isNaN(numericValue)) return false;

//   const wholeDigits = Math.floor(Math.abs(numericValue)).toString().length;
//   return wholeDigits >= 4;
// }

// // 🏷️ Helper: classify tablet dimensions into Long, Mid, Short
// function classifyTabletDimensions(attributes: any[]): { Long: any | null, Mid: any | null, Short: any | null } {
//   const dimensionAttrs = attributes.filter(attr => {
//     const name = attr.attributeName?.toLowerCase();
//     return ["width", "depth", "height", "length"].includes(name);
//   });

//   if (dimensionAttrs.length === 0) {
//     return { Long: null, Mid: null, Short: null };
//   }

//   const dimensionsWithValues = dimensionAttrs
//     .map(attr => {
//       const { numericValue } = extractUnitFromValue(attr.value || "0", attr.attributeName);
//       return { attr, numericValue };
//     })
//     .filter(d => !isNaN(d.numericValue))
//     .sort((a, b) => b.numericValue - a.numericValue);

//   const result = { Long: null, Mid: null, Short: null };
  
//   if (dimensionsWithValues.length >= 1) result.Long = dimensionsWithValues[0].attr;
//   if (dimensionsWithValues.length >= 2) result.Mid = dimensionsWithValues[1].attr;
//   if (dimensionsWithValues.length >= 3) result.Short = dimensionsWithValues[2].attr;

//   return result;
// }

// // 📱 Helper: determine if tablet dimensions should be treated as millimeters
// function shouldTabletDimensionsBeTreatedAsMillimeters(Long: any, Mid: any, Short: any): boolean {
//   const longDigits = Long ? countWholeDigits(Long.value, Long.attributeName) : 0;
//   const midDigits = Mid ? countWholeDigits(Mid.value, Mid.attributeName) : 0;
//   const shortDigits = Short ? countWholeDigits(Short.value, Short.attributeName) : 0;

//   if (Long && Mid && Short) {
//     if ((longDigits === 3) && (midDigits === 3) && (shortDigits === 2)) {
//       return true;
//     }
//   }

//   if ((Long && Mid) || (Long && Short) || (Mid && Short)) {
//     const hasLongOrMidWith3Digits = (Long && longDigits === 3) || (Mid && midDigits === 3);
//     const hasShortWith1Or2Digits = Short && (shortDigits === 1 || shortDigits === 2);
    
//     if (hasLongOrMidWith3Digits && hasShortWith1Or2Digits) {
//       return true;
//     }
//   }

//   const hasLongOrMidWith3Digits = (Long && longDigits === 3) || (Mid && midDigits === 3);
//   const hasShortWith2Or3Digits = Short && (shortDigits === 2 || shortDigits === 3);
  
//   if (hasLongOrMidWith3Digits || hasShortWith2Or3Digits) {
//     return true;
//   }

//   return false;
// }

// // 🔄 Process weight attribute with region-specific conversions
// function processWeightAttribute(attr: any, regionDetails: any[]) {
//   if (!attr?.value) return null;

//   const { numericValue, detectedUnit } = extractUnitFromValue(attr.value, attr.attributeName);
//   if (isNaN(numericValue)) return null;

//   let sourceUnit: string;
//   let valueInKg: number;

//   if (detectedUnit) {
//     sourceUnit = detectedUnit;
//     valueInKg = convertToKilograms(numericValue, detectedUnit);
//   } else if (shouldTreatAsGrams(attr.value, attr.attributeName)) {
//     sourceUnit = 'g';
//     valueInKg = convertToKilograms(numericValue, 'g');
//   } else {
//     const currentUnit = attr.unit?.name;
    
//     if (currentUnit === 'Kilogram' && numericValue >= 50 && numericValue <= 999) {
//       console.log(`⚠️ Suspicious weight detected: ${numericValue} ${currentUnit} -> treating as grams`);
//       sourceUnit = 'g';
//       valueInKg = convertToKilograms(numericValue, 'g');
//     } else {
//       sourceUnit = currentUnit === 'Pound' ? 'lb' : 'kg';
//       valueInKg = convertToKilograms(numericValue, sourceUnit);
//     }
//   }

//   const hasImperialRegion = regionDetails.some(region => region.system === "Imperial");
//   const hasMetricRegion = regionDetails.some(region => region.system === "Metric");

//   let targetUnit: string;
//   let targetValue: string;
//   let needsUpdate = false;

//   if (hasImperialRegion && !hasMetricRegion) {
//     targetUnit = "Pound";
//     targetValue = convertToPounds(valueInKg).toFixed(2);

//     if (attr.unit?.name !== "Pound" || Math.abs(parseFloat(attr.value) - parseFloat(targetValue)) > 0.01) {
//       needsUpdate = true;
//     }
//   } else {
//     targetUnit = "Kilogram";
//     targetValue = valueInKg.toFixed(3);

//     if (attr.unit?.name !== "Kilogram" || Math.abs(parseFloat(attr.value) - parseFloat(targetValue)) > 0.001) {
//       needsUpdate = true;
//     }
//   }

//   if (needsUpdate) {
//     console.log(`   🔧 WEIGHT UPDATE: ${attr.value} ${attr.unit?.name} -> ${targetValue} ${targetUnit} (detected as ${sourceUnit})`);
//     attr.value = targetValue;
//     attr.unit = {
//       _id: unitMap[targetUnit],
//       name: targetUnit
//     };
//     return { updated: true, oldValue: numericValue, newValue: targetValue, reason: `${sourceUnit} -> ${targetUnit}` };
//   } else {
//     return { updated: false };
//   }
// }

// // 🔄 Process dimension attribute and return region-specific values
// function processDimensionAttribute(attr: any, regionDetails: any[], categoryName: string, tabletDimensionsInfo?: { shouldUseMm: boolean }) {
//   if (!attr?.value) return null;

//   const { numericValue, detectedUnit } = extractUnitFromValue(attr.value, attr.attributeName);
//   if (isNaN(numericValue)) return null;

//   let sourceUnit: string;

//   if (detectedUnit) {
//     sourceUnit = detectedUnit;
//   } else if (categoryName.toLowerCase() === "laptop" && shouldTreatAsMillimeters(attr.attributeName, attr.value, categoryName)) {
//     sourceUnit = 'mm';
//   } else if (categoryName.toLowerCase() === "tablets" && tabletDimensionsInfo?.shouldUseMm) {
//     sourceUnit = 'mm';
//   } else {
//     sourceUnit = attr.unit?.name === 'Inch' ? 'in' : 'mm';
//   }

//   const valueInMm = convertToMillimeters(numericValue, sourceUnit);

//   let targetUnit: string;
//   let targetValue: string;
//   let needsUpdate = false;

//   const hasImperialRegion = regionDetails.some(region => region.system === "Imperial");
//   const hasMetricRegion = regionDetails.some(region => region.system === "Metric");

//   if (hasImperialRegion && !hasMetricRegion) {
//     targetUnit = "Inch";
//     targetValue = convertToInches(valueInMm).toFixed(2);

//     if (attr.unit?.name !== "Inch" || parseFloat(attr.value) !== parseFloat(targetValue)) {
//       needsUpdate = true;
//     }
//   } else {
//     targetUnit = "Millimeter";
//     targetValue = valueInMm.toFixed(2);

//     if (attr.unit?.name !== "Millimeter" || parseFloat(attr.value) !== parseFloat(targetValue)) {
//       needsUpdate = true;
//     }
//   }

//   if (needsUpdate) {
//     console.log(`   🔧 DIMENSION UPDATE: ${attr.attributeName} = ${attr.value} ${attr.unit?.name} -> ${targetValue} ${targetUnit} (detected as ${sourceUnit})`);
//     attr.value = targetValue;
//     attr.unit = {
//       _id: unitMap[targetUnit],
//       name: targetUnit
//     };
//     return { updated: true };
//   } else {
//     return { updated: false };
//   }
// }

// // --- Database connection ---
// async function connectToDatabase() {
//   try {
//     await mongoose.connect(process.env.DB as string, {
//       maxPoolSize: 50,
//       serverSelectionTimeoutMS: 15000,
//       socketTimeoutMS: 120000,
//       bufferCommands: false
//     });
//     console.log('✅ Connected to MongoDB');
//   } catch (error) {
//     console.error('❌ Failed to connect to MongoDB:', error);
//   }
// }

// // --- Process test products ---
// async function processTestProducts() {
//   const products = await getTestProducts();
  
//   if (products.length === 0) {
//     console.log('❌ No test products found! Check your configuration.');
//     return;
//   }

//   let totalUpdated = 0;
//   const bulkOps: any[] = [];

//   console.log('\n🔄 Processing test products...\n');

//   for (let i = 0; i < products.length; i++) {
//     const product = products[i];
//     console.log(`\n📦 Processing Product ${i + 1}/${products.length}: ${product.productName || 'Unnamed'}`);
//     console.log(`   ID: ${product._id}`);
//     console.log(`   Category: ${product.category?.categoryName || 'No category'}`);

//     const regionIds = product.regions || [];
//     const category = product.category;

//     if (!regionIds.length || !category) {
//       console.log('   ⏭️ Skipping - no regions or category');
//       continue;
//     }

//     const regionDetails = regionIds.map((r: any) => ({
//       regionName: r.regionName,
//       system: regionSystemMap[r.regionName] || "Metric"
//     }));

//     console.log(`   Regions: ${regionDetails.map(r => `${r.regionName} (${r.system})`).join(', ')}`);

//     const categoryName = category.categoryName;

//     if (!["laptop", "tablets"].includes(categoryName?.toLowerCase())) {
//       console.log('   ⏭️ Skipping - not laptop or tablet');
//       continue;
//     }

//     const attributes = product.attributes || [];
//     let hasUpdates = false;

//     // Process weight attributes
//     const weightAttrs = attributes.filter(attr => {
//       const name = attr.attributeName?.toLowerCase();
//       return name === "weight";
//     });

//     console.log(`   🏋️ Processing ${weightAttrs.length} weight attributes:`);
//     for (const weightAttr of weightAttrs) {
//       if (!weightAttr.value || isMixedValue(weightAttr.value, weightAttr.attributeName)) {
//         console.log(`     - ${weightAttr.attributeName}: SKIPPED (mixed/invalid value)`);
//         continue;
//       }

//       console.log(`     - ${weightAttr.attributeName}: ${weightAttr.value} ${weightAttr.unit?.name || 'No unit'}`);
//       const result = processWeightAttribute(weightAttr, regionDetails);
//       if (result?.updated) {
//         hasUpdates = true;
//       }
//     }

//     // Process dimension attributes
//     if (categoryName?.toLowerCase() === "laptop") {
//       const dimensionAttrs = attributes.filter(attr => {
//         const name = attr.attributeName?.toLowerCase();
//         return ["width", "depth", "height", "height (front)", "height (rear)"].includes(name);
//       });

//       console.log(`   📏 Processing ${dimensionAttrs.length} laptop dimension attributes:`);
//       for (const attr of dimensionAttrs) {
//         if (!attr.value || isMixedValue(attr.value, attr.attributeName)) {
//           console.log(`     - ${attr.attributeName}: SKIPPED (mixed/invalid value)`);
//           continue;
//         }

//         console.log(`     - ${attr.attributeName}: ${attr.value} ${attr.unit?.name || 'No unit'}`);
//         const result = processDimensionAttribute(attr, regionDetails, categoryName);
//         if (result?.updated) {
//           hasUpdates = true;
//         }
//       }
//     } 
//     else if (categoryName?.toLowerCase() === "tablets") {
//       const dimensionAttrs = attributes.filter(attr => {
//         const name = attr.attributeName?.toLowerCase();
//         return ["width", "depth", "height", "height (front)", "height (rear)", "length"].includes(name);
//       });

//       console.log(`   📱 Processing ${dimensionAttrs.length} tablet dimension attributes:`);
//       if (dimensionAttrs.length > 0) {
//         const { Long, Mid, Short } = classifyTabletDimensions(dimensionAttrs);
//         const shouldUseMm = shouldTabletDimensionsBeTreatedAsMillimeters(Long, Mid, Short);
//         const tabletInfo = { shouldUseMm };

//         console.log(`     Tablet dimension analysis: shouldUseMm = ${shouldUseMm}`);
//         if (Long) console.log(`     Long: ${Long.attributeName} = ${Long.value}`);
//         if (Mid) console.log(`     Mid: ${Mid.attributeName} = ${Mid.value}`);
//         if (Short) console.log(`     Short: ${Short.attributeName} = ${Short.value}`);

//         for (const attr of dimensionAttrs) {
//           if (!attr.value || isMixedValue(attr.value, attr.attributeName)) {
//             console.log(`     - ${attr.attributeName}: SKIPPED (mixed/invalid value)`);
//             continue;
//           }

//           console.log(`     - ${attr.attributeName}: ${attr.value} ${attr.unit?.name || 'No unit'}`);
//           const result = processDimensionAttribute(attr, regionDetails, categoryName, tabletInfo);
//           if (result?.updated) {
//             hasUpdates = true;
//           }
//         }
//       }
//     }

//     if (hasUpdates) {
//       totalUpdated++;
//       bulkOps.push({
//         updateOne: {
//           filter: { _id: product._id },
//           update: {
//             $set: {
//               attributes: product.attributes,
//               updatedAt: new Date()
//             }
//           }
//         }
//       });
//       console.log(`   ✅ Product will be updated`);
//     } else {
//       console.log(`   ➡️ No updates needed`);
//     }
//   }

//   // Execute bulk update
//   if (bulkOps.length > 0) {
//     console.log(`\n💾 Saving ${bulkOps.length} updated products to database...`);
//     await ProductModel.bulkWrite(bulkOps, { ordered: false });
//     console.log(`✅ Successfully updated ${totalUpdated} products!`);
//   } else {
//     console.log(`\n➡️ No products needed updates.`);
//   }
// }

// // --- Main processing function (modified for testing) ---
// async function fetchProducts() {
//   try {
//     if (TESTING_CONFIG.ENABLE_TESTING) {
//       console.log('🧪 TESTING MODE ENABLED');
//       await processTestProducts();
//     } else {
//       // Original production code remains the same
//       const BATCH_SIZE = 1000;
//       const totalCount = await ProductModel.countDocuments();
//       console.log(`📊 Products to process: ${totalCount.toLocaleString()}`);
//       // ... rest of original production code ...
//     }

//   } catch (error) {
//     console.error('❌ Error processing products:', error);
//   }
// }

// // --- Main runner ---
// async function main() {
//   console.log('🚀 Starting Unit Conversion Script...');
  
//   if (TESTING_CONFIG.ENABLE_TESTING) {
//     console.log('🧪 TESTING MODE - Processing specific products only');
//     console.log('📋 Test Configuration:');
//     if (TESTING_CONFIG.TEST_PRODUCT_IDS.length > 0) {
//       console.log(`   - Testing specific IDs: ${TESTING_CONFIG.TEST_PRODUCT_IDS.length} products`);
//     }
//     if (TESTING_CONFIG.TEST_PRODUCT_NAMES.length > 0) {
//       console.log(`   - Testing specific names: ${TESTING_CONFIG.TEST_PRODUCT_NAMES.join(', ')}`);
//     }
//     if (TESTING_CONFIG.TEST_BY_CATEGORY.ENABLED) {
//       console.log(`   - Testing by category: ${TESTING_CONFIG.TEST_BY_CATEGORY.CATEGORY_NAME} (${TESTING_CONFIG.TEST_BY_CATEGORY.LIMIT} products)`);
//     }
//   } else {
//     console.log('🚀 PRODUCTION MODE - Processing all products');
//   }

//   console.log('\n📋 Processing Rules:');
//   console.log('   💻 LAPTOP: 3-digit width/depth → mm, 2-digit height/height (front)/height (rear) → mm');
//   console.log('   📱 TABLET: Long/Mid with 3-digits + Short with 1-2 digits → all mm');
//   console.log('   📱 TABLET: Now includes Height (front) and Height (rear) attributes');
//   console.log('   ⚖️  WEIGHT: 3-digit AND 4+ digit values → treat as grams, convert to kg/lb');
//   console.log('   ⚖️  WEIGHT: kg/kilogram → kg (Metric) or lb (Imperial)');
//   console.log('   ⚖️  WEIGHT: gm/gram → convert to kg (Metric) or lb (Imperial)');
//   console.log('   🔹 OTHER: No special rules, use database/explicit units');

//   await connectToDatabase();
//   await loadUnits();
//   await fetchProducts();

//   await mongoose.disconnect();
//   console.log('🔌 Disconnected from MongoDB');
//   console.log('✅ Script completed successfully!');
// }

// // Handle process termination
// process.on('SIGINT', async () => {
//   console.log('\n⚠️ Received SIGINT, gracefully shutting down...');
//   await mongoose.disconnect();
//   process.exit(0);
// });

// main().catch(error => {
//   console.error('❌ Script failed:', error);
//   process.exit(1);
// });

// 4 final -------------------------------------------------------------------

// import mongoose from 'mongoose';
// import * as dotenv from 'dotenv';

// import { Product, ProductSchema } from '../src/products/products.schema';
// import { Region, RegionSchema } from '../src/regions/regions.schema';
// import { Category, CategorySchema } from '../src/categories/categories.schema';
// import { Unit, UnitSchema } from '../src/units/units.schema';

// dotenv.config();

// const ProductModel = mongoose.model(Product.name, ProductSchema, 'products');
// const RegionModel = mongoose.model(Region.name, RegionSchema, 'regions');
// const CategoryModel = mongoose.model(Category.name, CategorySchema, 'categories');
// const UnitModel = mongoose.model(Unit.name, UnitSchema, 'units');

// // 🌍 Region to Measurement System mapping - Only US is Imperial
// const regionSystemMap: Record<string, string> = {
//   "United States": "Imperial",
//   "United Kingdom": "Metric",
//   "Canada": "Metric",
//   "Europe": "Metric",
//   "Australia & New Zealand": "Metric",
//   "ANZ": "Metric",
//   "Asia-Pacific": "Metric",
//   "Neutral": "Metric"
// };

// // 🗂️ Unit map (name -> ObjectId)
// let unitMap: Record<string, mongoose.Types.ObjectId> = {};

// // 📥 Load units from DB
// async function loadUnits() {
//   const units = await UnitModel.find({ 
//     name: { $in: ["Inch", "Millimeter", "Kilogram", "Pound"] } 
//   }).select("_id name");
  
//   units.forEach(u => {
//     unitMap[u.name] = u._id;
//   });
//   console.log("✅ Units loaded:", unitMap);
// }

// // 🚨 Helper: Check if value is mixed/messy and should be skipped
// function isMixedValue(value: string, attributeName: string): boolean {
//   if (!value || value === null || value === undefined) {
//     return true;
//   }

//   const cleanValue = value.toString().trim();
//   const lowerValue = cleanValue.toLowerCase();

//   const dimensionKeywords = ['width', 'height', 'depth', 'length', 'weight'];
//   const foundKeywords = dimensionKeywords.filter(keyword => 
//     lowerValue.includes(keyword + ':') || lowerValue.includes(keyword + ' ')
//   );

//   if (foundKeywords.length > 1) {
//     return true;
//   }

//   if (cleanValue.length > 50) {
//     const numbers = cleanValue.match(/\d+\.?\d*/g) || [];
//     if (numbers.length > 2) {
//       return true;
//     }
//   }

//   return false;
// }

// // 🔍 Helper: Extract unit from value string with smart attribute-specific parsing
// function extractUnitFromValue(value: string, attributeName?: string): { numericValue: number; detectedUnit: string | null } {
//   const cleanValue = value.toString().trim();
//   const lowerValue = cleanValue.toLowerCase();
//   const lowerAttrName = attributeName?.toLowerCase() || "";

//   if (attributeName && lowerValue.includes(lowerAttrName.replace(/\s+/g, '').replace(/[()]/g, '') + ":")) {
//     const normalizedAttrName = lowerAttrName.replace(/[()]/g, '\\$&').replace(/\s+/g, '\\s*');
    
//     const patterns = [
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*in\\.?`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*inch`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*mm`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*millimeter`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*cm`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*centimeter`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*kg`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*kilogram`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*gm`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*gram`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*lb`, 'i'),
//       new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*pound`, 'i'),
//     ];

//     for (const pattern of patterns) {
//       const match = cleanValue.match(pattern);
//       if (match) {
//         const numericValue = parseFloat(match[1]);
//         let detectedUnit = null;
        
//         if (pattern.source.includes('in')) detectedUnit = 'in';
//         else if (pattern.source.includes('mm')) detectedUnit = 'mm';
//         else if (pattern.source.includes('cm')) detectedUnit = 'cm';
//         else if (pattern.source.includes('kg') || pattern.source.includes('kilogram')) detectedUnit = 'kg';
//         else if (pattern.source.includes('gm') || pattern.source.includes('gram')) detectedUnit = 'g';
//         else if (pattern.source.includes('lb') || pattern.source.includes('pound')) detectedUnit = 'lb';
        
//         return { numericValue, detectedUnit };
//       }
//     }
//   }

//   // Weight units
//   if (lowerValue.includes('kg') || lowerValue.includes('kilogram')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'kg' };
//   }

//   if (lowerValue.includes('gm') || lowerValue.includes('gram')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'g' };
//   }

//   if (lowerValue.includes('lb') || lowerValue.includes('pound')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'lb' };
//   }

//   // Dimension units
//   if (lowerValue.includes('mm') || lowerValue.includes('millimeter')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'mm' };
//   }

//   if (lowerValue.includes('cm') || lowerValue.includes('centimeter')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'cm' };
//   }

//   if (lowerValue.includes('in') || lowerValue.includes('inch')) {
//     const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//     return { numericValue: numeric, detectedUnit: 'in' };
//   }

//   const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
//   return { numericValue: numeric, detectedUnit: null };
// }

// // 📏 Helper: convert values between dimension units
// function convertToMillimeters(value: number, fromUnit: string): number {
//   switch (fromUnit) {
//     case 'mm': return value;
//     case 'cm': return value * 10;
//     case 'in': return value * 25.4;
//     default: return value;
//   }
// }

// function convertToInches(valueInMm: number): number {
//   return valueInMm / 25.4;
// }

// // ⚖️ Helper: convert values between weight units
// function convertToKilograms(value: number, fromUnit: string): number {
//   switch (fromUnit) {
//     case 'kg': return value;
//     case 'g': return value / 1000;
//     case 'lb': return value * 0.453592;
//     default: return value;
//   }
// }

// function convertToPounds(valueInKg: number): number {
//   return valueInKg / 0.453592;
// }

// // 📏 Helper: count digits before decimal with smart parsing
// function countWholeDigits(value: string, attributeName?: string): number {
//   const { numericValue } = extractUnitFromValue(value, attributeName);
//   if (isNaN(numericValue)) return 0;

//   const wholeNumber = Math.floor(Math.abs(numericValue));
//   return wholeNumber.toString().length;
// }

// // 📏 Helper: determine if dimension value should be treated as millimeters based on laptop rules ONLY
// function shouldTreatAsMillimeters(attributeName: string, value: string, categoryName: string): boolean {
//   const wholeDigits = countWholeDigits(value, attributeName);
//   const lowerAttrName = attributeName.toLowerCase();
//   const lowerCategoryName = categoryName.toLowerCase();

//   if (lowerCategoryName === "laptop") {
//     if (lowerAttrName === "width" || lowerAttrName === "depth") {
//       return wholeDigits === 3;
//     }

//     if (lowerAttrName === "height" || 
//         lowerAttrName === "height (front)" || 
//         lowerAttrName === "height (rear)") {
//       return wholeDigits === 2;
//     }
//   }

//   return false;
// }

// // ⚖️ Helper: determine if weight value should be treated as grams (4+ digits)
// function shouldTreatAsGrams(value: string, attributeName: string): boolean {
//   const { numericValue } = extractUnitFromValue(value, attributeName);
//   if (isNaN(numericValue)) return false;

//   const wholeDigits = Math.floor(Math.abs(numericValue)).toString().length;
//   return wholeDigits >= 4;
// }

// // 🏷️ Helper: classify tablet dimensions into Long, Mid, Short
// function classifyTabletDimensions(attributes: any[]): { Long: any | null, Mid: any | null, Short: any | null } {
//   const dimensionAttrs = attributes.filter(attr => {
//     const name = attr.attributeName?.toLowerCase();
//     return ["width", "depth", "height", "length"].includes(name);
//   });

//   if (dimensionAttrs.length === 0) {
//     return { Long: null, Mid: null, Short: null };
//   }

//   const dimensionsWithValues = dimensionAttrs
//     .map(attr => {
//       const { numericValue } = extractUnitFromValue(attr.value || "0", attr.attributeName);
//       return { attr, numericValue };
//     })
//     .filter(d => !isNaN(d.numericValue))
//     .sort((a, b) => b.numericValue - a.numericValue);

//   const result = { Long: null, Mid: null, Short: null };
  
//   if (dimensionsWithValues.length >= 1) result.Long = dimensionsWithValues[0].attr;
//   if (dimensionsWithValues.length >= 2) result.Mid = dimensionsWithValues[1].attr;
//   if (dimensionsWithValues.length >= 3) result.Short = dimensionsWithValues[2].attr;

//   return result;
// }

// // 📱 Helper: determine if tablet dimensions should be treated as millimeters
// function shouldTabletDimensionsBeTreatedAsMillimeters(Long: any, Mid: any, Short: any): boolean {
//   const longDigits = Long ? countWholeDigits(Long.value, Long.attributeName) : 0;
//   const midDigits = Mid ? countWholeDigits(Mid.value, Mid.attributeName) : 0;
//   const shortDigits = Short ? countWholeDigits(Short.value, Short.attributeName) : 0;

//   if (Long && Mid && Short) {
//     if ((longDigits === 3) && (midDigits === 3) && (shortDigits === 2)) {
//       return true;
//     }
//   }

//   if ((Long && Mid) || (Long && Short) || (Mid && Short)) {
//     const hasLongOrMidWith3Digits = (Long && longDigits === 3) || (Mid && midDigits === 3);
//     const hasShortWith1Or2Digits = Short && (shortDigits === 1 || shortDigits === 2);
    
//     if (hasLongOrMidWith3Digits && hasShortWith1Or2Digits) {
//       return true;
//     }
//   }

//   const hasLongOrMidWith3Digits = (Long && longDigits === 3) || (Mid && midDigits === 3);
//   const hasShortWith2Or3Digits = Short && (shortDigits === 2 || shortDigits === 3);
  
//   if (hasLongOrMidWith3Digits || hasShortWith2Or3Digits) {
//     return true;
//   }

//   return false;
// }

// // 🔄 Process weight attribute with region-specific conversions
// function processWeightAttribute(attr: any, regionDetails: any[]) {
//   if (!attr?.value) return null;

//   const { numericValue, detectedUnit } = extractUnitFromValue(attr.value, attr.attributeName);
//   if (isNaN(numericValue)) return null;

//   let sourceUnit: string;
//   let valueInKg: number;

//   if (detectedUnit) {
//     sourceUnit = detectedUnit;
//     valueInKg = convertToKilograms(numericValue, detectedUnit);
//   } else if (shouldTreatAsGrams(attr.value, attr.attributeName)) {
//     sourceUnit = 'g';
//     valueInKg = convertToKilograms(numericValue, 'g');
//   } else {
//     const currentUnit = attr.unit?.name;
    
//     if (currentUnit === 'Kilogram' && numericValue >= 50 && numericValue <= 999) {
//       console.log(`⚠️ Suspicious weight detected: ${numericValue} ${currentUnit} -> treating as grams`);
//       sourceUnit = 'g';
//       valueInKg = convertToKilograms(numericValue, 'g');
//     } else {
//       sourceUnit = currentUnit === 'Pound' ? 'lb' : 'kg';
//       valueInKg = convertToKilograms(numericValue, sourceUnit);
//     }
//   }

//   const hasImperialRegion = regionDetails.some(region => region.system === "Imperial");
//   const hasMetricRegion = regionDetails.some(region => region.system === "Metric");

//   let targetUnit: string;
//   let targetValue: string;
//   let needsUpdate = false;

//   if (hasImperialRegion && !hasMetricRegion) {
//     targetUnit = "Pound";
//     targetValue = convertToPounds(valueInKg).toFixed(2);

//     if (attr.unit?.name !== "Pound" || Math.abs(parseFloat(attr.value) - parseFloat(targetValue)) > 0.01) {
//       needsUpdate = true;
//     }
//   } else {
//     targetUnit = "Kilogram";
//     targetValue = valueInKg.toFixed(3);

//     if (attr.unit?.name !== "Kilogram" || Math.abs(parseFloat(attr.value) - parseFloat(targetValue)) > 0.001) {
//       needsUpdate = true;
//     }
//   }

//   if (needsUpdate) {
//     console.log(`   🔧 WEIGHT UPDATE: ${attr.value} ${attr.unit?.name} -> ${targetValue} ${targetUnit} (detected as ${sourceUnit})`);
//     attr.value = targetValue;
//     attr.unit = {
//       _id: unitMap[targetUnit],
//       name: targetUnit
//     };
//     return { updated: true, oldValue: numericValue, newValue: targetValue, reason: `${sourceUnit} -> ${targetUnit}` };
//   } else {
//     return { updated: false };
//   }
// }

// // 🔄 Process dimension attribute and return region-specific values
// function processDimensionAttribute(attr: any, regionDetails: any[], categoryName: string, tabletDimensionsInfo?: { shouldUseMm: boolean }) {
//   if (!attr?.value) return null;

//   const { numericValue, detectedUnit } = extractUnitFromValue(attr.value, attr.attributeName);
//   if (isNaN(numericValue)) return null;

//   let sourceUnit: string;

//   if (detectedUnit) {
//     sourceUnit = detectedUnit;
//   } else if (categoryName.toLowerCase() === "laptop" && shouldTreatAsMillimeters(attr.attributeName, attr.value, categoryName)) {
//     sourceUnit = 'mm';
//   } else if (categoryName.toLowerCase() === "tablets" && tabletDimensionsInfo?.shouldUseMm) {
//     sourceUnit = 'mm';
//   } else {
//     sourceUnit = attr.unit?.name === 'Inch' ? 'in' : 'mm';
//   }

//   const valueInMm = convertToMillimeters(numericValue, sourceUnit);

//   let targetUnit: string;
//   let targetValue: string;
//   let needsUpdate = false;

//   const hasImperialRegion = regionDetails.some(region => region.system === "Imperial");
//   const hasMetricRegion = regionDetails.some(region => region.system === "Metric");

//   if (hasImperialRegion && !hasMetricRegion) {
//     targetUnit = "Inch";
//     targetValue = convertToInches(valueInMm).toFixed(2);

//     if (attr.unit?.name !== "Inch" || parseFloat(attr.value) !== parseFloat(targetValue)) {
//       needsUpdate = true;
//     }
//   } else {
//     targetUnit = "Millimeter";
//     targetValue = valueInMm.toFixed(2);

//     if (attr.unit?.name !== "Millimeter" || parseFloat(attr.value) !== parseFloat(targetValue)) {
//       needsUpdate = true;
//     }
//   }

//   if (needsUpdate) {
//     console.log(`   🔧 DIMENSION UPDATE: ${attr.attributeName} = ${attr.value} ${attr.unit?.name} -> ${targetValue} ${targetUnit} (detected as ${sourceUnit})`);
//     attr.value = targetValue;
//     attr.unit = {
//       _id: unitMap[targetUnit],
//       name: targetUnit
//     };
//     return { updated: true };
//   } else {
//     return { updated: false };
//   }
// }

// // --- Database connection ---
// async function connectToDatabase() {
//   try {
//     await mongoose.connect(process.env.DB as string, {
//       maxPoolSize: 50,
//       serverSelectionTimeoutMS: 15000,
//       socketTimeoutMS: 120000,
//       bufferCommands: false
//     });
//     console.log('✅ Connected to MongoDB');
//   } catch (error) {
//     console.error('❌ Failed to connect to MongoDB:', error);
//   }
// }

// // --- Process all products in batches ---
// async function fetchProducts() {
//   try {
//     const BATCH_SIZE = 1000;
//     const totalCount = await ProductModel.countDocuments();
//     console.log(`📊 Products to process: ${totalCount.toLocaleString()}`);

//     let processedCount = 0;
//     let updatedCount = 0;
//     let errorCount = 0;

//     while (processedCount < totalCount) {
//       const products = await ProductModel.find()
//         .skip(processedCount)
//         .limit(BATCH_SIZE)
//         .populate('regions', 'regionName')
//         .populate('category', 'categoryName')
//         .lean();

//       console.log(`\n📦 Processing batch ${Math.floor(processedCount / BATCH_SIZE) + 1}/${Math.ceil(totalCount / BATCH_SIZE)} (${products.length} products)`);

//       const bulkOps: any[] = [];

//       for (const product of products) {
//         try {
//           const regionIds = product.regions || [];
//           const category = product.category;

//           if (!regionIds.length || !category) {
//             continue;
//           }

//           const regionDetails = regionIds.map((r: any) => ({
//             regionName: r.regionName,
//             system: regionSystemMap[r.regionName] || "Metric"
//           }));

//           const categoryName = category.categoryName;

//           if (!["laptop", "tablets"].includes(categoryName?.toLowerCase())) {
//             continue;
//           }

//           const attributes = product.attributes || [];
//           let hasUpdates = false;

//           // Process weight attributes
//           const weightAttrs = attributes.filter(attr => {
//             const name = attr.attributeName?.toLowerCase();
//             return name === "weight";
//           });

//           for (const weightAttr of weightAttrs) {
//             if (!weightAttr.value || isMixedValue(weightAttr.value, weightAttr.attributeName)) {
//               continue;
//             }

//             const result = processWeightAttribute(weightAttr, regionDetails);
//             if (result?.updated) {
//               hasUpdates = true;
//             }
//           }

//           // Process dimension attributes
//           if (categoryName?.toLowerCase() === "laptop") {
//             const dimensionAttrs = attributes.filter(attr => {
//               const name = attr.attributeName?.toLowerCase();
//               return ["width", "depth", "height", "height (front)", "height (rear)"].includes(name);
//             });

//             for (const attr of dimensionAttrs) {
//               if (!attr.value || isMixedValue(attr.value, attr.attributeName)) {
//                 continue;
//               }

//               const result = processDimensionAttribute(attr, regionDetails, categoryName);
//               if (result?.updated) {
//                 hasUpdates = true;
//               }
//             }
//           } 
//           else if (categoryName?.toLowerCase() === "tablets") {
//             const dimensionAttrs = attributes.filter(attr => {
//               const name = attr.attributeName?.toLowerCase();
//               return ["width", "depth", "height", "height (front)", "height (rear)", "length"].includes(name);
//             });

//             if (dimensionAttrs.length > 0) {
//               const { Long, Mid, Short } = classifyTabletDimensions(dimensionAttrs);
//               const shouldUseMm = shouldTabletDimensionsBeTreatedAsMillimeters(Long, Mid, Short);
//               const tabletInfo = { shouldUseMm };

//               for (const attr of dimensionAttrs) {
//                 if (!attr.value || isMixedValue(attr.value, attr.attributeName)) {
//                   continue;
//                 }

//                 const result = processDimensionAttribute(attr, regionDetails, categoryName, tabletInfo);
//                 if (result?.updated) {
//                   hasUpdates = true;
//                 }
//               }
//             }
//           }

//           if (hasUpdates) {
//             bulkOps.push({
//               updateOne: {
//                 filter: { _id: product._id },
//                 update: {
//                   $set: {
//                     attributes: product.attributes,
//                     updatedAt: new Date()
//                   }
//                 }
//               }
//             });
//           }

//         } catch (error) {
//           errorCount++;
//           console.error(`❌ Error processing product ${product._id}:`, error);
//         }
//       }

//       // Execute bulk update for this batch
//       if (bulkOps.length > 0) {
//         await ProductModel.bulkWrite(bulkOps, { ordered: false });
//         updatedCount += bulkOps.length;
//         console.log(`✅ Updated ${bulkOps.length} products in this batch`);
//       }

//       processedCount += products.length;
//       console.log(`📊 Progress: ${processedCount.toLocaleString()}/${totalCount.toLocaleString()} (${((processedCount / totalCount) * 100).toFixed(1)}%)`);
//     }

//     console.log(`\n🎉 Processing complete!`);
//     console.log(`   📊 Total processed: ${processedCount.toLocaleString()}`);
//     console.log(`   ✅ Total updated: ${updatedCount.toLocaleString()}`);
//     console.log(`   ❌ Errors: ${errorCount.toLocaleString()}`);

//   } catch (error) {
//     console.error('❌ Error processing products:', error);
//   }
// }

// // --- Main runner ---
// async function main() {
//   console.log('🚀 Starting Unit Conversion Script...');
  
//   console.log('\n📋 Processing Rules:');
//   console.log('   💻 LAPTOP: 3-digit width/depth → mm, 2-digit height/height (front)/height (rear) → mm');
//   console.log('   📱 TABLET: Long/Mid with 3-digits + Short with 1-2 digits → all mm');
//   console.log('   📱 TABLET: Now includes Height (front) and Height (rear) attributes');
//   console.log('   ⚖️  WEIGHT: 3-digit AND 4+ digit values → treat as grams, convert to kg/lb');
//   console.log('   ⚖️  WEIGHT: kg/kilogram → kg (Metric) or lb (Imperial)');
//   console.log('   ⚖️  WEIGHT: gm/gram → convert to kg (Metric) or lb (Imperial)');
//   console.log('   🔹 OTHER: No special rules, use database/explicit units');

//   await connectToDatabase();
//   await loadUnits();
//   await fetchProducts();

//   await mongoose.disconnect();
//   console.log('🔌 Disconnected from MongoDB');
//   console.log('✅ Script completed successfully!');
// }

// // Handle process termination
// process.on('SIGINT', async () => {
//   console.log('\n⚠️ Received SIGINT, gracefully shutting down...');
//   await mongoose.disconnect();
//   process.exit(0);
// });

// main().catch(error => {
//   console.error('❌ Script failed:', error);
//   process.exit(1);
// });

// monitor--------------------------------------------------------------

import mongoose from 'mongoose';
import * as dotenv from 'dotenv';

import { Product, ProductSchema } from '../src/products/products.schema';
import { Region, RegionSchema } from '../src/regions/regions.schema';
import { Category, CategorySchema } from '../src/categories/categories.schema';
import { Unit, UnitSchema } from '../src/units/units.schema';

dotenv.config();

const ProductModel = mongoose.model(Product.name, ProductSchema, 'products');
const RegionModel = mongoose.model(Region.name, RegionSchema, 'regions');
const CategoryModel = mongoose.model(Category.name, CategorySchema, 'categories');
const UnitModel = mongoose.model(Unit.name, UnitSchema, 'units');

// 🌍 Region to Measurement System mapping - Only US is Imperial
const regionSystemMap: Record<string, string> = {
  "United States": "Imperial",
  "United Kingdom": "Metric",
  "Canada": "Metric",
  "Europe": "Metric",
  "Australia & New Zealand": "Metric",
  "ANZ": "Metric",
  "Asia-Pacific": "Metric",
  "Neutral": "Metric"
};

// 🗂️ Unit map (name -> ObjectId)
let unitMap: Record<string, mongoose.Types.ObjectId> = {};

// 📥 Load units from DB
async function loadUnits() {
  const units = await UnitModel.find({ 
    name: { $in: ["Inch", "Millimeter", "Kilogram", "Pound"] } 
  }).select("_id name");
  
  units.forEach(u => {
    unitMap[u.name] = u._id;
  });
  console.log("✅ Units loaded:", unitMap);
}

// 🚨 Helper: Check if value is mixed/messy and should be skipped
function isMixedValue(value: string, attributeName: string): boolean {
  if (!value || value === null || value === undefined) {
    return true;
  }

  const cleanValue = value.toString().trim();
  const lowerValue = cleanValue.toLowerCase();

  const dimensionKeywords = ['width', 'height', 'depth', 'length', 'weight'];
  const foundKeywords = dimensionKeywords.filter(keyword => 
    lowerValue.includes(keyword + ':') || lowerValue.includes(keyword + ' ')
  );

  if (foundKeywords.length > 1) {
    return true;
  }

  if (cleanValue.length > 50) {
    const numbers = cleanValue.match(/\d+\.?\d*/g) || [];
    if (numbers.length > 2) {
      return true;
    }
  }

  return false;
}

// 🔍 Helper: Extract unit from value string with smart attribute-specific parsing
function extractUnitFromValue(value: string, attributeName?: string): { numericValue: number; detectedUnit: string | null } {
  const cleanValue = value.toString().trim();
  const lowerValue = cleanValue.toLowerCase();
  const lowerAttrName = attributeName?.toLowerCase() || "";

  if (attributeName && lowerValue.includes(lowerAttrName.replace(/\s+/g, '').replace(/[()]/g, '') + ":")) {
    const normalizedAttrName = lowerAttrName.replace(/[()]/g, '\\$&').replace(/\s+/g, '\\s*');
    
    const patterns = [
      new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*in\\.?`, 'i'),
      new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*inch`, 'i'),
      new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*mm`, 'i'),
      new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*millimeter`, 'i'),
      new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*cm`, 'i'),
      new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*centimeter`, 'i'),
      new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*kg`, 'i'),
      new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*kilogram`, 'i'),
      new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*gm`, 'i'),
      new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*gram`, 'i'),
      new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*lb`, 'i'),
      new RegExp(`${normalizedAttrName}:\\s*([\\d.]+)\\s*pound`, 'i'),
    ];

    for (const pattern of patterns) {
      const match = cleanValue.match(pattern);
      if (match) {
        const numericValue = parseFloat(match[1]);
        let detectedUnit = null;
        
        if (pattern.source.includes('in')) detectedUnit = 'in';
        else if (pattern.source.includes('mm')) detectedUnit = 'mm';
        else if (pattern.source.includes('cm')) detectedUnit = 'cm';
        else if (pattern.source.includes('kg') || pattern.source.includes('kilogram')) detectedUnit = 'kg';
        else if (pattern.source.includes('gm') || pattern.source.includes('gram')) detectedUnit = 'g';
        else if (pattern.source.includes('lb') || pattern.source.includes('pound')) detectedUnit = 'lb';
        
        return { numericValue, detectedUnit };
      }
    }
  }

  // Weight units
  if (lowerValue.includes('kg') || lowerValue.includes('kilogram')) {
    const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
    return { numericValue: numeric, detectedUnit: 'kg' };
  }

  if (lowerValue.includes('gm') || lowerValue.includes('gram')) {
    const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
    return { numericValue: numeric, detectedUnit: 'g' };
  }

  if (lowerValue.includes('lb') || lowerValue.includes('pound')) {
    const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
    return { numericValue: numeric, detectedUnit: 'lb' };
  }

  // Dimension units
  if (lowerValue.includes('mm') || lowerValue.includes('millimeter')) {
    const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
    return { numericValue: numeric, detectedUnit: 'mm' };
  }

  if (lowerValue.includes('cm') || lowerValue.includes('centimeter')) {
    const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
    return { numericValue: numeric, detectedUnit: 'cm' };
  }

  if (lowerValue.includes('in') || lowerValue.includes('inch')) {
    const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
    return { numericValue: numeric, detectedUnit: 'in' };
  }

  const numeric = parseFloat(cleanValue.replace(/[^\d.]/g, ""));
  return { numericValue: numeric, detectedUnit: null };
}

// 📏 Helper: convert values between dimension units
function convertToMillimeters(value: number, fromUnit: string): number {
  switch (fromUnit) {
    case 'mm': return value;
    case 'cm': return value * 10;
    case 'in': return value * 25.4;
    default: return value;
  }
}

function convertToInches(valueInMm: number): number {
  return valueInMm / 25.4;
}

// ⚖️ Helper: convert values between weight units
function convertToKilograms(value: number, fromUnit: string): number {
  switch (fromUnit) {
    case 'kg': return value;
    case 'g': return value / 1000;
    case 'lb': return value * 0.453592;
    default: return value;
  }
}

function convertToPounds(valueInKg: number): number {
  return valueInKg / 0.453592;
}

// 📏 Helper: count digits before decimal with smart parsing
function countWholeDigits(value: string, attributeName?: string): number {
  const { numericValue } = extractUnitFromValue(value, attributeName);
  if (isNaN(numericValue)) return 0;

  const wholeNumber = Math.floor(Math.abs(numericValue));
  return wholeNumber.toString().length;
}

// 📏 Helper: determine if dimension value should be treated as millimeters - NOW INCLUDES MONITOR
function shouldTreatAsMillimeters(attributeName: string, value: string, categoryName: string): boolean {
  const wholeDigits = countWholeDigits(value, attributeName);
  const lowerAttrName = attributeName.toLowerCase();
  const lowerCategoryName = categoryName.toLowerCase();

  // 💻 LAPTOP RULES (original)
  if (lowerCategoryName === "laptop") {
    if (lowerAttrName === "width" || lowerAttrName === "depth") {
      return wholeDigits === 3;
    }

    if (lowerAttrName === "height" || 
        lowerAttrName === "height (front)" || 
        lowerAttrName === "height (rear)") {
      return wholeDigits === 2;
    }
  }

  // 🖥️ MONITOR RULES (same as laptop)
  if (lowerCategoryName === "monitor") {
    if (lowerAttrName === "width" || lowerAttrName === "depth") {
      return wholeDigits === 3;
    }

    if (lowerAttrName === "height" || 
        lowerAttrName === "height (front)" || 
        lowerAttrName === "height (rear)") {
      return wholeDigits === 2;
    }
  }

  return false;
}

// ⚖️ Helper: determine if weight value should be treated as grams (4+ digits)
function shouldTreatAsGrams(value: string, attributeName: string): boolean {
  const { numericValue } = extractUnitFromValue(value, attributeName);
  if (isNaN(numericValue)) return false;

  const wholeDigits = Math.floor(Math.abs(numericValue)).toString().length;
  return wholeDigits >= 4;
}

// 🏷️ Helper: classify tablet dimensions into Long, Mid, Short
function classifyTabletDimensions(attributes: any[]): { Long: any | null, Mid: any | null, Short: any | null } {
  const dimensionAttrs = attributes.filter(attr => {
    const name = attr.attributeName?.toLowerCase();
    return ["width", "depth", "height", "length"].includes(name);
  });

  if (dimensionAttrs.length === 0) {
    return { Long: null, Mid: null, Short: null };
  }

  const dimensionsWithValues = dimensionAttrs
    .map(attr => {
      const { numericValue } = extractUnitFromValue(attr.value || "0", attr.attributeName);
      return { attr, numericValue };
    })
    .filter(d => !isNaN(d.numericValue))
    .sort((a, b) => b.numericValue - a.numericValue);

  const result = { Long: null, Mid: null, Short: null };
  
  if (dimensionsWithValues.length >= 1) result.Long = dimensionsWithValues[0].attr;
  if (dimensionsWithValues.length >= 2) result.Mid = dimensionsWithValues[1].attr;
  if (dimensionsWithValues.length >= 3) result.Short = dimensionsWithValues[2].attr;

  return result;
}

// 📱 Helper: determine if tablet dimensions should be treated as millimeters
function shouldTabletDimensionsBeTreatedAsMillimeters(Long: any, Mid: any, Short: any): boolean {
  const longDigits = Long ? countWholeDigits(Long.value, Long.attributeName) : 0;
  const midDigits = Mid ? countWholeDigits(Mid.value, Mid.attributeName) : 0;
  const shortDigits = Short ? countWholeDigits(Short.value, Short.attributeName) : 0;

  if (Long && Mid && Short) {
    if ((longDigits === 3) && (midDigits === 3) && (shortDigits === 2)) {
      return true;
    }
  }

  if ((Long && Mid) || (Long && Short) || (Mid && Short)) {
    const hasLongOrMidWith3Digits = (Long && longDigits === 3) || (Mid && midDigits === 3);
    const hasShortWith1Or2Digits = Short && (shortDigits === 1 || shortDigits === 2);
    
    if (hasLongOrMidWith3Digits && hasShortWith1Or2Digits) {
      return true;
    }
  }

  const hasLongOrMidWith3Digits = (Long && longDigits === 3) || (Mid && midDigits === 3);
  const hasShortWith2Or3Digits = Short && (shortDigits === 2 || shortDigits === 3);
  
  if (hasLongOrMidWith3Digits || hasShortWith2Or3Digits) {
    return true;
  }

  return false;
}

// 🔄 Process weight attribute with region-specific conversions
function processWeightAttribute(attr: any, regionDetails: any[]) {
  if (!attr?.value) return null;

  const { numericValue, detectedUnit } = extractUnitFromValue(attr.value, attr.attributeName);
  if (isNaN(numericValue)) return null;

  let sourceUnit: string;
  let valueInKg: number;

  if (detectedUnit) {
    sourceUnit = detectedUnit;
    valueInKg = convertToKilograms(numericValue, detectedUnit);
  } else if (shouldTreatAsGrams(attr.value, attr.attributeName)) {
    sourceUnit = 'g';
    valueInKg = convertToKilograms(numericValue, 'g');
  } else {
    const currentUnit = attr.unit?.name;
    
    if (currentUnit === 'Kilogram' && numericValue >= 50 && numericValue <= 999) {
      console.log(`⚠️ Suspicious weight detected: ${numericValue} ${currentUnit} -> treating as grams`);
      sourceUnit = 'g';
      valueInKg = convertToKilograms(numericValue, 'g');
    } else {
      sourceUnit = currentUnit === 'Pound' ? 'lb' : 'kg';
      valueInKg = convertToKilograms(numericValue, sourceUnit);
    }
  }

  const hasImperialRegion = regionDetails.some(region => region.system === "Imperial");
  const hasMetricRegion = regionDetails.some(region => region.system === "Metric");

  let targetUnit: string;
  let targetValue: string;
  let needsUpdate = false;

  if (hasImperialRegion && !hasMetricRegion) {
    targetUnit = "Pound";
    targetValue = convertToPounds(valueInKg).toFixed(2);

    if (attr.unit?.name !== "Pound" || Math.abs(parseFloat(attr.value) - parseFloat(targetValue)) > 0.01) {
      needsUpdate = true;
    }
  } else {
    targetUnit = "Kilogram";
    targetValue = valueInKg.toFixed(3);

    if (attr.unit?.name !== "Kilogram" || Math.abs(parseFloat(attr.value) - parseFloat(targetValue)) > 0.001) {
      needsUpdate = true;
    }
  }

  if (needsUpdate) {
    console.log(`   🔧 WEIGHT UPDATE: ${attr.value} ${attr.unit?.name} -> ${targetValue} ${targetUnit} (detected as ${sourceUnit})`);
    attr.value = targetValue;
    attr.unit = {
      _id: unitMap[targetUnit],
      name: targetUnit
    };
    return { updated: true, oldValue: numericValue, newValue: targetValue, reason: `${sourceUnit} -> ${targetUnit}` };
  } else {
    return { updated: false };
  }
}

// 🔄 Process dimension attribute and return region-specific values
function processDimensionAttribute(attr: any, regionDetails: any[], categoryName: string, tabletDimensionsInfo?: { shouldUseMm: boolean }) {
  if (!attr?.value) return null;

  const { numericValue, detectedUnit } = extractUnitFromValue(attr.value, attr.attributeName);
  if (isNaN(numericValue)) return null;

  let sourceUnit: string;

  if (detectedUnit) {
    sourceUnit = detectedUnit;
  } else if ((categoryName.toLowerCase() === "monitor") && 
             shouldTreatAsMillimeters(attr.attributeName, attr.value, categoryName)) {
    sourceUnit = 'mm';
  } else if (categoryName.toLowerCase() === "tablets" && tabletDimensionsInfo?.shouldUseMm) {
    sourceUnit = 'mm';
  } else {
    sourceUnit = attr.unit?.name === 'Inch' ? 'in' : 'mm';
  }

  const valueInMm = convertToMillimeters(numericValue, sourceUnit);

  let targetUnit: string;
  let targetValue: string;
  let needsUpdate = false;

  const hasImperialRegion = regionDetails.some(region => region.system === "Imperial");
  const hasMetricRegion = regionDetails.some(region => region.system === "Metric");

  if (hasImperialRegion && !hasMetricRegion) {
    targetUnit = "Inch";
    targetValue = convertToInches(valueInMm).toFixed(2);

    if (attr.unit?.name !== "Inch" || parseFloat(attr.value) !== parseFloat(targetValue)) {
      needsUpdate = true;
    }
  } else {
    targetUnit = "Millimeter";
    targetValue = valueInMm.toFixed(2);

    if (attr.unit?.name !== "Millimeter" || parseFloat(attr.value) !== parseFloat(targetValue)) {
      needsUpdate = true;
    }
  }

  if (needsUpdate) {
    console.log(`   🔧 DIMENSION UPDATE: ${attr.attributeName} = ${attr.value} ${attr.unit?.name} -> ${targetValue} ${targetUnit} (detected as ${sourceUnit})`);
    attr.value = targetValue;
    attr.unit = {
      _id: unitMap[targetUnit],
      name: targetUnit
    };
    return { updated: true };
  } else {
    return { updated: false };
  }
}

// --- Database connection ---
async function connectToDatabase() {
  try {
    await mongoose.connect(process.env.DB as string, {
      maxPoolSize: 50,
      serverSelectionTimeoutMS: 15000,
      socketTimeoutMS: 120000,
      bufferCommands: false
    });
    console.log('✅ Connected to MongoDB');
  } catch (error) {
    console.error('❌ Failed to connect to MongoDB:', error);
  }
}

// --- Process all products in batches ---
async function fetchProducts() {
  try {
    const BATCH_SIZE = 1000;
    const totalCount = await ProductModel.countDocuments();
    console.log(`📊 Products to process: ${totalCount.toLocaleString()}`);

    let processedCount = 0;
    let updatedCount = 0;
    let errorCount = 0;

    while (processedCount < totalCount) {
      const products = await ProductModel.find()
        .skip(processedCount)
        .limit(BATCH_SIZE)
        .populate('regions', 'regionName')
        .populate('category', 'categoryName')
        .lean();

      console.log(`\n📦 Processing batch ${Math.floor(processedCount / BATCH_SIZE) + 1}/${Math.ceil(totalCount / BATCH_SIZE)} (${products.length} products)`);

      const bulkOps: any[] = [];

      for (const product of products) {
        try {
          const regionIds = product.regions || [];
          const category = product.category;

          if (!regionIds.length || !category) {
            continue;
          }

          const regionDetails = regionIds.map((r: any) => ({
            regionName: r.regionName,
            system: regionSystemMap[r.regionName] || "Metric"
          }));

          const categoryName = category.categoryName;

          // 🆕 UPDATED: Now includes "monitor" category along with laptop and tablets
          if (!["laptop", "tablets", "monitor"].includes(categoryName?.toLowerCase())) {
            continue;
          }

          const attributes = product.attributes || [];
          let hasUpdates = false;

          // Process weight attributes
          const weightAttrs = attributes.filter(attr => {
            const name = attr.attributeName?.toLowerCase();
            return name === "weight";
          });

          for (const weightAttr of weightAttrs) {
            if (!weightAttr.value || isMixedValue(weightAttr.value, weightAttr.attributeName)) {
              continue;
            }

            const result = processWeightAttribute(weightAttr, regionDetails);
            if (result?.updated) {
              hasUpdates = true;
            }
          }

          // Process dimension attributes
          // 🆕 LAPTOP + MONITOR: Same rules applied
          if (categoryName?.toLowerCase() === "laptop" || categoryName?.toLowerCase() === "monitor") {
            const dimensionAttrs = attributes.filter(attr => {
              const name = attr.attributeName?.toLowerCase();
              return ["width", "depth", "height", "height (front)", "height (rear)"].includes(name);
            });

            for (const attr of dimensionAttrs) {
              if (!attr.value || isMixedValue(attr.value, attr.attributeName)) {
                continue;
              }

              const result = processDimensionAttribute(attr, regionDetails, categoryName);
              if (result?.updated) {
                hasUpdates = true;
              }
            }
          } 
          else if (categoryName?.toLowerCase() === "tablets") {
            const dimensionAttrs = attributes.filter(attr => {
              const name = attr.attributeName?.toLowerCase();
              return ["width", "depth", "height", "height (front)", "height (rear)", "length"].includes(name);
            });

            if (dimensionAttrs.length > 0) {
              const { Long, Mid, Short } = classifyTabletDimensions(dimensionAttrs);
              const shouldUseMm = shouldTabletDimensionsBeTreatedAsMillimeters(Long, Mid, Short);
              const tabletInfo = { shouldUseMm };

              for (const attr of dimensionAttrs) {
                if (!attr.value || isMixedValue(attr.value, attr.attributeName)) {
                  continue;
                }

                const result = processDimensionAttribute(attr, regionDetails, categoryName, tabletInfo);
                if (result?.updated) {
                  hasUpdates = true;
                }
              }
            }
          }

          if (hasUpdates) {
            bulkOps.push({
              updateOne: {
                filter: { _id: product._id },
                update: {
                  $set: {
                    attributes: product.attributes,
                    updatedAt: new Date()
                  }
                }
              }
            });
          }

        } catch (error) {
          errorCount++;
          console.error(`❌ Error processing product ${product._id}:`, error);
        }
      }

      // Execute bulk update for this batch
      if (bulkOps.length > 0) {
        await ProductModel.bulkWrite(bulkOps, { ordered: false });
        updatedCount += bulkOps.length;
        console.log(`✅ Updated ${bulkOps.length} products in this batch`);
      }

      processedCount += products.length;
      console.log(`📊 Progress: ${processedCount.toLocaleString()}/${totalCount.toLocaleString()} (${((processedCount / totalCount) * 100).toFixed(1)}%)`);
    }

    console.log(`\n🎉 Processing complete!`);
    console.log(`   📊 Total processed: ${processedCount.toLocaleString()}`);
    console.log(`   ✅ Total updated: ${updatedCount.toLocaleString()}`);
    console.log(`   ❌ Errors: ${errorCount.toLocaleString()}`);

  } catch (error) {
    console.error('❌ Error processing products:', error);
  }
}

// --- Main runner ---
async function main() {
  console.log('🚀 Starting Unit Conversion Script...');
  
  console.log('\n📋 Processing Rules:');
  console.log('   💻 LAPTOP: 3-digit width/depth → mm, 2-digit height/height (front)/height (rear) → mm');
  console.log('   🖥️  MONITOR: 3-digit width/depth → mm, 2-digit height/height (front)/height (rear) → mm'); // 🆕 NEW RULE
  console.log('   📱 TABLET: Long/Mid with 3-digits + Short with 1-2 digits → all mm');
  console.log('   📱 TABLET: Now includes Height (front) and Height (rear) attributes');
  console.log('   ⚖️  WEIGHT: 3-digit AND 4+ digit values → treat as grams, convert to kg/lb');
  console.log('   ⚖️  WEIGHT: kg/kilogram → kg (Metric) or lb (Imperial)');
  console.log('   ⚖️  WEIGHT: gm/gram → convert to kg (Metric) or lb (Imperial)');
  console.log('   🔹 OTHER: No special rules, use database/explicit units');

  await connectToDatabase();
  await loadUnits();
  await fetchProducts();

  await mongoose.disconnect();
  console.log('🔌 Disconnected from MongoDB');
  console.log('✅ Script completed successfully!');
}

// Handle process termination
process.on('SIGINT', async () => {
  console.log('\n⚠️ Received SIGINT, gracefully shutting down...');
  await mongoose.disconnect();
  process.exit(0);
});

main().catch(error => {
  console.error('❌ Script failed:', error);
  process.exit(1);
});
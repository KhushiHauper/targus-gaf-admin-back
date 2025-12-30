// import mongoose from 'mongoose';
// import * as dotenv from 'dotenv';
// import { Product, ProductSchema } from '../src/products/products.schema';
// import { Region, RegionSchema } from '../src/regions/regions.schema';

// dotenv.config();

// const ProductModel = mongoose.model(Product.name, ProductSchema, 'products');
// const RegionModel = mongoose.model(Region.name, RegionSchema, 'regions');

// // Global region cache
// let allValidRegions: Set<string> = new Set();
// let regionIdToName: Map<string, string> = new Map();

// // Deletion tracking
// const deletionLog: any[] = [];
// let totalDeleted = 0;

// // --- Database connection ---
// async function connectToDatabase() {
//   try {
//     await mongoose.connect(process.env.DB as string, {
//       maxPoolSize: 50,
//       serverSelectionTimeoutMS: 15000,
//       socketTimeoutMS: 120000,
//       bufferCommands: false,
//     });
//     console.log('✅ Connected to MongoDB');
//   } catch (error) {
//     console.error('❌ Failed to connect to MongoDB:', error);
//     process.exit(1);
//   }
// }

// // --- Function to load all valid regions ---
// async function loadAllValidRegions() {
//   try {
//     console.log('🌐 Loading all valid regions from database...');
    
//     const regions = await RegionModel.find({ status: 'active' }, '_id regionName').lean();
    
//     allValidRegions.clear();
//     regionIdToName.clear();
    
//     regions.forEach(region => {
//       const regionIdStr = region._id.toString();
//       allValidRegions.add(regionIdStr);
//       regionIdToName.set(regionIdStr, region.regionName);
//     });
    
//     console.log(`✅ Loaded ${regions.length} valid regions`);
//     console.log('📋 Available regions:');
    
//     // Show first 10 regions as sample
//     const sampleRegions = regions.slice(0, 10);
//     sampleRegions.forEach((region, index) => {
//       console.log(`   ${index + 1}. ${region.regionName} (${region._id})`);
//     });
    
//     if (regions.length > 10) {
//       console.log(`   ... and ${regions.length - 10} more regions`);
//     }
    
//     return regions;
    
//   } catch (error) {
//     console.error('❌ Error loading regions:', error);
//     throw error;
//   }
// }

// // --- Function to validate and clean product regions ---
// function validateAndCleanRegions(product: any): {
//   validRegions: string[];
//   invalidRegions: string[];
//   regionNames: string[];
//   hasInvalidRegions: boolean;
//   hasNoValidRegions: boolean;
//   totalRegionCount: number;
// } {
//   if (!product.regions || !Array.isArray(product.regions)) {
//     return {
//       validRegions: [],
//       invalidRegions: [],
//       regionNames: [],
//       hasInvalidRegions: false,
//       hasNoValidRegions: true,
//       totalRegionCount: 0
//     };
//   }
  
//   const validRegions: string[] = [];
//   const invalidRegions: string[] = [];
//   const regionNames: string[] = [];
  
//   product.regions.forEach((regionId: any) => {
//     const regionIdStr = regionId.toString();
    
//     if (allValidRegions.has(regionIdStr)) {
//       validRegions.push(regionIdStr);
//       const regionName = regionIdToName.get(regionIdStr);
//       if (regionName) {
//         regionNames.push(regionName);
//       }
//     } else {
//       invalidRegions.push(regionIdStr);
//     }
//   });
  
//   const totalRegionCount = validRegions.length + invalidRegions.length;
  
//   return {
//     validRegions,
//     invalidRegions,
//     regionNames,
//     hasInvalidRegions: invalidRegions.length > 0,
//     hasNoValidRegions: validRegions.length === 0,
//     totalRegionCount                           
//   };
// }

// // --- Function to normalize string for comparison ---
// function normalizeString(str: string | null | undefined): string {
//   if (!str) return '';
//   return str.toString().trim().toLowerCase();
// }

// // --- Function to create unique key for product (including regions) ---
// function createProductKey(product: any, validRegions: string[]): string {
//   const displayName = normalizeString(product.displayName);
//   const modelNumber = normalizeString(product.modelNumber);
//   const brand = normalizeString(product.brand);
//   const model = normalizeString(product.model);
//   const familyName = normalizeString(product.familyName);
  
//   // Sort regions to ensure consistent key
//   const sortedRegions = validRegions.sort().join(',');
  
//   return `${displayName}|${modelNumber}|${brand}|${model}|${familyName}|${sortedRegions}`;
// }

// // --- Function to safely delete a product ---
// async function deleteProduct(productId: string, productDetails: any, reason: string): Promise<boolean> {
//   try {
//     console.log(`🗑️  Deleting product: ${productId}`);
//     console.log(`   Reason: ${reason}`);
//     console.log(`   Brand: ${productDetails.brand || 'N/A'}`);
//     console.log(`   Model: ${productDetails.model || 'N/A'}`);
//     console.log(`   Display Name: ${productDetails.displayName || 'N/A'}`);
//     console.log(`   Valid Regions: [${productDetails.regionNames.join(', ') || 'None'}]`);
//     if (productDetails.invalidRegions.length > 0) {
//       console.log(`   Invalid Regions: [${productDetails.invalidRegions.join(', ')}]`);
//     }
    
//     const result = await ProductModel.deleteOne({ _id: productId });
    
//     if (result.deletedCount === 1) {
//       console.log(`   ✅ Successfully deleted product: ${productId}`);
      
//       // Log deletion
//       deletionLog.push({
//         productId,
//         brand: productDetails.brand,
//         model: productDetails.model,
//         displayName: productDetails.displayName,
//         modelNumber: productDetails.modelNumber,
//         familyName: productDetails.familyName,
//         regionNames: productDetails.regionNames,
//         invalidRegions: productDetails.invalidRegions,
//         createdAt: productDetails.createdAt,
//         deletedAt: new Date(),
//         reason: reason
//       });
      
//       totalDeleted++;
//       return true;
//     } else {
//       console.log(`   ❌ Failed to delete product: ${productId} (not found)`);
//       return false;
//     }
    
//   } catch (error) {
//     console.error(`   ❌ Error deleting product ${productId}:`, error);
//     return false;
//   }
// }

// // --- Function to process deletions based on your requirements ---
// async function processAndDeleteProducts(limitProducts: number = 500, maxDeletions: number = 20) {
//   try {
//     console.log('\n🚀 PROCESSING PRODUCT DELETIONS');
//     console.log('⚠️  WARNING: This will actually delete products!');
//     console.log('=' .repeat(60));
    
//     // Fetch products
//     console.log(`📊 Fetching first ${limitProducts} products from database...`);
//     const allProducts = await ProductModel.find()
//       .limit(limitProducts)
//       .lean();
    
//     console.log(`📈 Total products fetched: ${allProducts.length}`);
    
//     // Process products with region validation
//     const processedProducts: any[] = [];
//     const productsToDelete: any[] = [];
    
//     allProducts.forEach((product) => {
//       const regionValidation = validateAndCleanRegions(product);
      
//       const processedProduct = {
//         ...product,
//         validRegions: regionValidation.validRegions,
//         invalidRegions: regionValidation.invalidRegions,
//         regionNames: regionValidation.regionNames,
//         hasInvalidRegions: regionValidation.hasInvalidRegions,
//         hasNoValidRegions: regionValidation.hasNoValidRegions
//       };
      
//       processedProducts.push(processedProduct);
      
//       // CASE 1: Products with invalid regions or no valid regions should be deleted
//       if (regionValidation.hasInvalidRegions || regionValidation.hasNoValidRegions) {
//         let reason = '';
//         if (regionValidation.hasNoValidRegions) {
//           reason = 'No valid regions found';
//         } else if (regionValidation.hasInvalidRegions) {
//           reason = `Contains invalid region IDs: [${regionValidation.invalidRegions.join(', ')}]`;
//         }
        
//         productsToDelete.push({
//           ...processedProduct,
//           deletionReason: reason,
//           priority: 1 // High priority for invalid region products
//         });
//       }
//     });
    
//     // CASE 2: Find duplicates based on displayName, modelNumber, brand, model, familyName, and regions
//     const validProducts = processedProducts.filter(p => 
//       !p.hasInvalidRegions && !p.hasNoValidRegions
//     );
    
//     // Group valid products by their unique key
//     const productGroups = new Map<string, any[]>();
    
//     validProducts.forEach(product => {
//       const productKey = createProductKey(product, product.validRegions);
      
//       if (!productGroups.has(productKey)) {
//         productGroups.set(productKey, []);
//       }
      
//       productGroups.get(productKey)!.push(product);
//     });
    
//     console.log(`📊 Found ${productGroups.size} unique product groups from valid products`);
    
//     // Find duplicates within valid products
//     let duplicateGroupsFound = 0;
    
//     for (const [productKey, products] of productGroups) {
//       if (products.length <= 1) {
//         continue;
//       }
      
//       duplicateGroupsFound++;
//       console.log(`\n📦 DUPLICATE GROUP ${duplicateGroupsFound}: ${products[0].brand || 'N/A'} ${products[0].model || 'N/A'}`);
//       console.log(`   📋 Total duplicate products: ${products.length}`);
//       console.log(`   🔑 Key: ${products[0].displayName} | ${products[0].modelNumber} | Regions: [${products[0].regionNames.join(', ')}]`);
      
//       // Sort by preference (oldest creation date first to keep the original)
//       products.sort((a, b) => {
//         return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
//       });
      
//       console.log(`      ✅ KEEPING (Oldest):`);
//       console.log(`         ID: ${products[0]._id}`);
//       console.log(`         Created: ${new Date(products[0].createdAt).toLocaleDateString()}`);
      
//       console.log(`      ❌ MARKING FOR DELETION:`);
      
//       // Mark the rest for deletion
//       for (let i = 1; i < products.length; i++) {
//         const product = products[i];
//         console.log(`         ${i}. ID: ${product._id}`);
//         console.log(`            Created: ${new Date(product.createdAt).toLocaleDateString()}`);
        
//         productsToDelete.push({
//           ...product,
//           deletionReason: 'Duplicate product (same displayName, modelNumber, brand, model, familyName, and regions)',
//           priority: 2 // Lower priority than invalid region products
//         });
//       }
//     }
    
//     // Sort products to delete by priority (invalid regions first, then duplicates)
//     productsToDelete.sort((a, b) => a.priority - b.priority);
    
//     console.log('\n' + '=' .repeat(60));
//     console.log('📊 DELETION SUMMARY:');
//     console.log('=' .repeat(60));
//     console.log(`📈 Total products analyzed: ${processedProducts.length}`);
    
//     const invalidRegionProducts = productsToDelete.filter(p => p.priority === 1);
//     const duplicateProducts = productsToDelete.filter(p => p.priority === 2);
    
//     console.log(`🚨 Products with invalid/no regions: ${invalidRegionProducts.length}`);
//     console.log(`🔍 Duplicate products found: ${duplicateProducts.length}`);
//     console.log(`❌ Total products marked for deletion: ${productsToDelete.length}`);
//     console.log(`⚠️  Max deletions allowed this run: ${maxDeletions}`);
    
//     if (productsToDelete.length === 0) {
//       console.log('\n🎉 NO PRODUCTS TO DELETE! Your database is clean.');
//       return {
//         totalAnalyzed: processedProducts.length,
//         invalidRegionProducts: 0,
//         duplicatesFound: 0,
//         deleted: 0,
//         skipped: 0
//       };
//     }
    
//     // Limit deletions for safety
//     const productsToDeleteLimited = productsToDelete.slice(0, maxDeletions);
//     const skippedDeletions = productsToDelete.length - productsToDeleteLimited.length;
    
//     if (skippedDeletions > 0) {
//       console.log(`⚠️  Limiting deletions to first ${maxDeletions} products for safety`);
//       console.log(`📋 ${skippedDeletions} products will be skipped this run`);
//     }
    
//     console.log('\n🚨 STARTING ACTUAL DELETIONS:');
//     console.log('=' .repeat(60));
    
//     // Actually delete the products
//     let successfulDeletions = 0;
//     let failedDeletions = 0;
    
//     for (let i = 0; i < productsToDeleteLimited.length; i++) {
//       const product = productsToDeleteLimited[i];
      
//       console.log(`\n${i + 1}/${productsToDeleteLimited.length} DELETING PRODUCT:`);
//       console.log('─'.repeat(40));
      
//       const success = await deleteProduct(product._id.toString(), product, product.deletionReason);
      
//       if (success) {
//         successfulDeletions++;
//       } else {
//         failedDeletions++;
//       }
      
//       // Add small delay between deletions for safety
//       await new Promise(resolve => setTimeout(resolve, 100));
//     }
    
//     console.log('\n' + '=' .repeat(60));
//     console.log('🏁 DELETION COMPLETED!');
//     console.log('=' .repeat(60));
//     console.log(`✅ Successfully deleted: ${successfulDeletions} products`);
//     console.log(`❌ Failed deletions: ${failedDeletions} products`);
//     console.log(`📋 Skipped for safety: ${skippedDeletions} products`);
//     console.log(`📈 Total analyzed: ${processedProducts.length} products`);
    
//     if (successfulDeletions > 0) {
//       console.log('\n📝 DELETION LOG:');
//       deletionLog.forEach((log, index) => {
//         console.log(`${index + 1}. ${log.brand || 'N/A'} ${log.model || 'N/A'} (${log.productId})`);
//         console.log(`   Display Name: ${log.displayName || 'N/A'}`);
//         console.log(`   Regions: [${log.regionNames.join(', ') || 'None'}]`);
//         console.log(`   Reason: ${log.reason}`);
//         console.log(`   Deleted at: ${log.deletedAt.toISOString()}`);
//       });
//     }
    
//     return {
//       totalAnalyzed: processedProducts.length,
//       invalidRegionProducts: invalidRegionProducts.length,
//       duplicatesFound: duplicateProducts.length,
//       deleted: successfulDeletions,
//       failed: failedDeletions,
//       skipped: skippedDeletions,
//       deletionLog
//     };
    
//   } catch (error) {
//     console.error('❌ Error during product deletion:', error);
//     throw error;
//   }
// }

// // --- Main runner ---
// async function main() {
//   console.log('🚀 PRODUCT DELETION SCRIPT');
//   console.log('⚠️  WARNING: This will ACTUALLY DELETE products!');
//   console.log('📋 DELETION CRITERIA:');
//   console.log('   1. Products with invalid region IDs');
//   console.log('   2. Products with no valid regions');
//   console.log('   3. Duplicate products (same displayName, modelNumber, brand, model, familyName, regions)');
//   console.log('=' .repeat(60));
  
//   // Configuration
//   const LIMIT_PRODUCTS = 1000;     // Analyze first 500 products
//   const MAX_DELETIONS = 500;       // Delete maximum 20 products per run
//   const CONFIRMATION_REQUIRED = true;
  
//   try {
//     await connectToDatabase();
    
//     // CRITICAL: Load all valid regions first
//     await loadAllValidRegions();
    
//     // Show database stats
//     const totalProducts = await ProductModel.countDocuments();
//     console.log(`\n📊 Current database status:`);
//     console.log(`   Total products in database: ${totalProducts}`);
//     console.log(`   Will analyze first: ${LIMIT_PRODUCTS} products`);
//     console.log(`   Max deletions per run: ${MAX_DELETIONS} products`);
    
//     if (CONFIRMATION_REQUIRED) {
//       console.log('\n⚠️  CONFIRMATION REQUIRED:');
//       console.log('   This script will ACTUALLY DELETE products!');
//       console.log('   Make sure you have a database backup before proceeding.');
//       console.log('   Press Ctrl+C to cancel, or wait 10 seconds to continue...');
      
//       await new Promise(resolve => setTimeout(resolve, 10000));
//       console.log('   ✅ Proceeding with deletion...');
//     }
    
//     // Main deletion process
//     const results = await processAndDeleteProducts(LIMIT_PRODUCTS, MAX_DELETIONS);
    
//     console.log('\n🎯 SUMMARY:');
//     console.log('=' .repeat(60));
//     console.log(`📊 Products analyzed: ${results.totalAnalyzed}`);
//     console.log(`🚨 Invalid region products: ${results.invalidRegionProducts}`);
//     console.log(`🔍 Duplicate products: ${results.duplicatesFound}`);
//     console.log(`✅ Successfully deleted: ${results.deleted}`);
//     console.log(`❌ Failed deletions: ${results.failed}`);
//     console.log(`📋 Skipped for safety: ${results.skipped}`);
    
//     // Final database stats
//     const finalProductCount = await ProductModel.countDocuments();
//     console.log(`\n📊 Final database status:`);
//     console.log(`   Total products now: ${finalProductCount}`);
//     console.log(`   Products deleted this run: ${totalProducts - finalProductCount}`);
    
//   } catch (error) {
//     console.error('❌ Script failed:', error);
//   } finally {
//     await mongoose.disconnect();
//     console.log('\n🔌 Disconnected from MongoDB');
//     console.log('✅ Script completed!');
//   }
// }

// // Handle process termination
// process.on('SIGINT', async () => {
//   console.log('\n⚠️ Received SIGINT, gracefully shutting down...');
//   console.log(`📊 Deleted ${totalDeleted} products before interruption`);
//   await mongoose.disconnect();
//   process.exit(0);
// });

// // Run the script
// main().catch(error => {
//   console.error('❌ Script failed:', error);
//   process.exit(1);
// });

import mongoose from 'mongoose';
import * as dotenv from 'dotenv';
import { Product, ProductSchema } from '../src/products/products.schema';
import { Region, RegionSchema } from '../src/regions/regions.schema';

dotenv.config();

const ProductModel = mongoose.model(Product.name, ProductSchema, 'products');
const RegionModel = mongoose.model(Region.name, RegionSchema, 'regions');

// Global region cache
let allValidRegions: Set<string> = new Set();
let regionIdToName: Map<string, string> = new Map();

// Deletion tracking
const deletionLog: any[] = [];
let totalDeleted = 0;

// --- Database connection ---
async function connectToDatabase() {
  try {
    await mongoose.connect(process.env.DB as string, {
      maxPoolSize: 50,
      serverSelectionTimeoutMS: 15000,
      socketTimeoutMS: 120000,
      bufferCommands: false,
    });
    console.log('✅ Connected to MongoDB');
  } catch (error) {
    console.error('❌ Failed to connect to MongoDB:', error);
    process.exit(1);
  }
}

// --- Function to load all valid regions ---
async function loadAllValidRegions() {
  try {
    console.log('🌐 Loading all valid regions from database...');
    
    const regions = await RegionModel.find({ status: 'active' }, '_id regionName').lean();
    
    allValidRegions.clear();
    regionIdToName.clear();
    
    regions.forEach(region => {
      const regionIdStr = region._id.toString();
      allValidRegions.add(regionIdStr);
      regionIdToName.set(regionIdStr, region.regionName);
    });
    
    console.log(`✅ Loaded ${regions.length} valid regions`);
    console.log('📋 Available regions:');
    
    // Show first 10 regions as sample
    const sampleRegions = regions.slice(0, 10);
    sampleRegions.forEach((region, index) => {
      console.log(`   ${index + 1}. ${region.regionName} (${region._id})`);
    });
    
    if (regions.length > 10) {
      console.log(`   ... and ${regions.length - 10} more regions`);
    }
    
    return regions;
    
  } catch (error) {
    console.error('❌ Error loading regions:', error);
    throw error;
  }
}

// --- Function to validate and clean product regions ---
function validateAndCleanRegions(product: any): {
  validRegions: string[];
  invalidRegions: string[];
  regionNames: string[];
  hasInvalidRegions: boolean;
  hasNoValidRegions: boolean;
  totalRegionCount: number;
} {
  if (!product.regions || !Array.isArray(product.regions)) {
    return {
      validRegions: [],
      invalidRegions: [],
      regionNames: [],
      hasInvalidRegions: false,
      hasNoValidRegions: true,
      totalRegionCount: 0
    };
  }
  
  const validRegions: string[] = [];
  const invalidRegions: string[] = [];
  const regionNames: string[] = [];
  
  product.regions.forEach((regionId: any) => {
    const regionIdStr = regionId.toString();
    
    if (allValidRegions.has(regionIdStr)) {
      validRegions.push(regionIdStr);
      const regionName = regionIdToName.get(regionIdStr);
      if (regionName) {
        regionNames.push(regionName);
      }
    } else {
      invalidRegions.push(regionIdStr);
    }
  });
  
  const totalRegionCount = validRegions.length + invalidRegions.length;
  
  return {
    validRegions,
    invalidRegions,
    regionNames,
    hasInvalidRegions: invalidRegions.length > 0,
    hasNoValidRegions: validRegions.length === 0,
    totalRegionCount                           
  };
}

// --- Function to safely delete a product ---
async function deleteProduct(productId: string, productDetails: any, reason: string): Promise<boolean> {
  try {
    console.log(`🗑️  Deleting product: ${productId}`);
    console.log(`   Reason: ${reason}`);
    console.log(`   Brand: ${productDetails.brand || 'N/A'}`);
    console.log(`   Model: ${productDetails.model || 'N/A'}`);
    console.log(`   Display Name: ${productDetails.displayName || 'N/A'}`);
    console.log(`   Valid Regions: [${productDetails.regionNames.join(', ') || 'None'}]`);
    if (productDetails.invalidRegions.length > 0) {
      console.log(`   Invalid Regions: [${productDetails.invalidRegions.join(', ')}]`);
    }
    
    const result = await ProductModel.deleteOne({ _id: productId });
    
    if (result.deletedCount === 1) {
      console.log(`   ✅ Successfully deleted product: ${productId}`);
      
      // Log deletion
      deletionLog.push({
        productId,
        brand: productDetails.brand,
        model: productDetails.model,
        displayName: productDetails.displayName,
        modelNumber: productDetails.modelNumber,
        familyName: productDetails.familyName,
        regionNames: productDetails.regionNames,
        invalidRegions: productDetails.invalidRegions,
        createdAt: productDetails.createdAt,
        deletedAt: new Date(),
        reason: reason
      });
      
      totalDeleted++;
      return true;
    } else {
      console.log(`   ❌ Failed to delete product: ${productId} (not found)`);
      return false;
    }
    
  } catch (error) {
    console.error(`   ❌ Error deleting product ${productId}:`, error);
    return false;
  }
}

// --- Function to process deletions in batches (ONLY INVALID REGIONS) ---
async function processAndDeleteProducts(batchSize: number = 1000, maxDeletionsPerBatch: number = 500) {
  try {
    console.log('\n🚀 PROCESSING PRODUCT DELETIONS (INVALID REGIONS ONLY)');
    console.log('⚠️  WARNING: This will ONLY delete products with INVALID region IDs!');
    console.log('📋 Products with NO regions or duplicate products will be KEPT!');
    console.log('=' .repeat(60));
    
    const totalProducts = await ProductModel.countDocuments();
    console.log(`📊 Total products in database: ${totalProducts}`);
    
    let processedCount = 0;
    let skip = 0;
    let hasMoreProducts = true;
    
    while (hasMoreProducts) {
      console.log(`\n🔄 PROCESSING BATCH: Starting from product ${skip + 1}`);
      console.log('─'.repeat(50));
      
      // Fetch products in batches
      console.log(`📊 Fetching ${batchSize} products from database...`);
      const allProducts = await ProductModel.find()
        .skip(skip)
        .limit(batchSize)
        .lean();
      
      if (allProducts.length === 0) {
        console.log('✅ No more products to process.');
        hasMoreProducts = false;
        break;
      }
      
      console.log(`📈 Products fetched in this batch: ${allProducts.length}`);
      
      // Process products with region validation
      const processedProducts: any[] = [];
      const productsToDelete: any[] = [];
      
      allProducts.forEach((product) => {
        const regionValidation = validateAndCleanRegions(product);
        
        const processedProduct = {
          ...product,
          validRegions: regionValidation.validRegions,
          invalidRegions: regionValidation.invalidRegions,
          regionNames: regionValidation.regionNames,
          hasInvalidRegions: regionValidation.hasInvalidRegions,
          hasNoValidRegions: regionValidation.hasNoValidRegions
        };
        
        processedProducts.push(processedProduct);
        
        // ONLY DELETE: Products with invalid regions (NOT products with no regions or duplicates)
        if (regionValidation.hasInvalidRegions) {
          const reason = `Contains invalid region IDs: [${regionValidation.invalidRegions.join(', ')}]`;
          
          productsToDelete.push({
            ...processedProduct,
            deletionReason: reason
          });
        }
      });
      
      console.log('\n' + '─'.repeat(50));
      console.log('📊 BATCH ANALYSIS SUMMARY:');
      console.log('─'.repeat(50));
      console.log(`📈 Products analyzed in this batch: ${processedProducts.length}`);
      
      const invalidRegionProducts = productsToDelete.length;
      const noRegionProducts = processedProducts.filter(p => p.hasNoValidRegions && !p.hasInvalidRegions).length;
      const validProducts = processedProducts.filter(p => !p.hasInvalidRegions && !p.hasNoValidRegions).length;
      
      console.log(`🚨 Products with INVALID regions (WILL DELETE): ${invalidRegionProducts}`);
      console.log(`📝 Products with NO regions (WILL KEEP): ${noRegionProducts}`);
      console.log(`✅ Products with valid regions only (WILL KEEP): ${validProducts}`);
      console.log(`❌ Total products marked for deletion: ${productsToDelete.length}`);
      
      if (productsToDelete.length > 0) {
        // Limit deletions per batch for stability
        const productsToDeleteLimited = productsToDelete.slice(0, maxDeletionsPerBatch);
        const skippedInBatch = productsToDelete.length - productsToDeleteLimited.length;
        
        if (skippedInBatch > 0) {
          console.log(`⚠️  Processing ${maxDeletionsPerBatch} deletions per batch for stability`);
          console.log(`📋 ${skippedInBatch} products will be processed in next iterations`);
        }
        
        console.log('\n🚨 STARTING BATCH DELETIONS (INVALID REGIONS ONLY):');
        console.log('─'.repeat(50));
        
        // Actually delete the products
        let batchSuccessfulDeletions = 0;
        let batchFailedDeletions = 0;
        
        for (let i = 0; i < productsToDeleteLimited.length; i++) {
          const product = productsToDeleteLimited[i];
          
          console.log(`\n${i + 1}/${productsToDeleteLimited.length} DELETING PRODUCT WITH INVALID REGIONS:`);
          
          const success = await deleteProduct(product._id.toString(), product, product.deletionReason);
          
          if (success) {
            batchSuccessfulDeletions++;
          } else {
            batchFailedDeletions++;
          }
          
          // Add small delay between deletions for database stability
          await new Promise(resolve => setTimeout(resolve, 50));
        }
        
        console.log(`\n✅ Batch completed: ${batchSuccessfulDeletions} deleted, ${batchFailedDeletions} failed`);
      } else {
        console.log('\n🎉 No products with invalid regions found in this batch!');
      }
      
      processedCount += processedProducts.length;
      skip += batchSize;
      
      // Check if we processed fewer products than requested (means we're at the end)
      if (allProducts.length < batchSize) {
        hasMoreProducts = false;
      }
      
      console.log(`\n📊 Progress: ${processedCount}/${totalProducts} products processed`);
      console.log(`📊 Total deleted so far: ${totalDeleted} products (invalid regions only)`);
      
      // Add delay between batches
      if (hasMoreProducts) {
        console.log('\n⏳ Waiting 2 seconds before next batch...');
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
    
    return {
      totalProcessed: processedCount,
      totalDeleted: totalDeleted,
      deletionLog
    };
    
  } catch (error) {
    console.error('❌ Error during product deletion:', error);
    throw error;
  }
}

// --- Main runner ---
async function main() {
  console.log('🚀 PRODUCT DELETION SCRIPT - INVALID REGIONS ONLY');
  console.log('⚠️  WARNING: This will ONLY delete products with INVALID region IDs!');
  console.log('📋 DELETION CRITERIA:');
  console.log('   ✅ Products with invalid region IDs - WILL DELETE');
  console.log('   ❌ Products with no regions - WILL KEEP');
  console.log('   ❌ Duplicate products - WILL KEEP');
  console.log('=' .repeat(60));
  
  // Production Configuration
  const BATCH_SIZE = 1000;              // Process 1000 products per batch
  const MAX_DELETIONS_PER_BATCH = 500;  // Delete max 500 products per batch
  const CONFIRMATION_REQUIRED = true;   // Require confirmation for production
  
  try {
    await connectToDatabase();
    
    // CRITICAL: Load all valid regions first
    await loadAllValidRegions();
    
    // Show database stats
    const totalProducts = await ProductModel.countDocuments();
    console.log(`\n📊 Current database status:`);
    console.log(`   Total products in database: ${totalProducts}`);
    console.log(`   Batch size: ${BATCH_SIZE} products per batch`);
    console.log(`   Max deletions per batch: ${MAX_DELETIONS_PER_BATCH} products`);
    console.log(`   Estimated batches needed: ${Math.ceil(totalProducts / BATCH_SIZE)}`);
    
    if (CONFIRMATION_REQUIRED) {
      console.log('\n⚠️  PRODUCTION MODE CONFIRMATION:');
      console.log('   This script will ONLY delete products with INVALID region IDs!');
      console.log('   Products with no regions or duplicate products will be PRESERVED.');
      console.log('   Make sure you have a COMPLETE database backup before proceeding.');
      console.log('   Press Ctrl+C to cancel, or wait 15 seconds to continue...');
      
      await new Promise(resolve => setTimeout(resolve, 15000));
      console.log('   ✅ Proceeding with invalid regions deletion process...');
    }
    
    const startTime = new Date();
    console.log(`\n🚀 Starting deletion process at: ${startTime.toISOString()}`);
    
    // Main deletion process
    const results = await processAndDeleteProducts(BATCH_SIZE, MAX_DELETIONS_PER_BATCH);
    
    const endTime = new Date();
    const duration = Math.round((endTime.getTime() - startTime.getTime()) / 1000);
    
    console.log('\n' + '='.repeat(60));
    console.log('🏁 INVALID REGIONS DELETION COMPLETED!');
    console.log('=' .repeat(60));
    console.log(`📊 Total products processed: ${results.totalProcessed}`);
    console.log(`✅ Total products deleted (invalid regions only): ${results.totalDeleted}`);
    console.log(`⏱️  Total time taken: ${Math.floor(duration / 60)}m ${duration % 60}s`);
    
    // Final database stats
    const finalProductCount = await ProductModel.countDocuments();
    console.log(`\n📊 Final database status:`);
    console.log(`   Total products now: ${finalProductCount}`);
    console.log(`   Products removed: ${totalProducts - finalProductCount}`);
    
    if (results.totalDeleted > 0) {
      console.log('\n📝 FINAL DELETION SUMMARY:');
      console.log(`   Total deletions logged: ${deletionLog.length}`);
      console.log('   All deleted products had invalid region IDs.');
      console.log('   See detailed logs above for individual product information.');
    } else {
      console.log('\n🎉 No products with invalid regions found in database!');
      console.log('   All products have valid region IDs or no regions at all.');
    }
    
  } catch (error) {
    console.error('❌ Production script failed:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\n🔌 Disconnected from MongoDB');
    console.log('✅ Production script completed!');
  }
}

// Handle process termination gracefully
process.on('SIGINT', async () => {
  console.log('\n⚠️ Received SIGINT, gracefully shutting down...');
  console.log(`📊 Total deleted: ${totalDeleted} products (invalid regions only) before interruption`);
  console.log('💾 Deletion log preserved in memory');
  
  if (deletionLog.length > 0) {
    console.log(`📋 Deletion records logged: ${deletionLog.length}`);
  }
  
  await mongoose.disconnect();
  process.exit(0);
});

// Handle uncaught exceptions
process.on('uncaughtException', async (error) => {
  console.error('❌ Uncaught Exception:', error);
  console.log(`📊 Total deleted: ${totalDeleted} products (invalid regions only) before error`);
  
  if (deletionLog.length > 0) {
    console.log(`📋 Deletion records logged: ${deletionLog.length}`);
  }
  
  await mongoose.disconnect();
  process.exit(1);
});

// Run the script
main().catch(error => {
  console.error('❌ Production script failed:', error);
  process.exit(1);
});
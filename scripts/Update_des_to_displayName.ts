import mongoose from 'mongoose';
import * as dotenv from 'dotenv';

import { Product, ProductSchema } from '../src/products/products.schema';

dotenv.config();

const ProductModel = mongoose.model(Product.name, ProductSchema, 'products');

async function connectToDatabase() {
  await mongoose.connect(process.env.DB as string);
  console.log("✅ Connected to MongoDB");
}

async function getTotalProductCount() {
  const totalCount = await ProductModel.countDocuments();
  console.log(`📊 Total Products in database: ${totalCount}`);
  return totalCount;
}

async function getProductsNeedingUpdate() {
  const filter = {
    $or: [
      { description: null },
      { description: '' },
      { description: { $exists: false } }
    ],
    displayName: { $exists: true, $nin: [null, ''] },
    // deletedAt: null
  };
  
  const count = await ProductModel.countDocuments(filter);
  console.log(`📝 Products needing description update: ${count}`);
  return count;
}

async function updateProductDescriptions(testMode = true) {
  const filter = {
    $or: [
      { description: null },
      { description: '' },
      { description: { $exists: false } }
    ],
    displayName: { $exists: true,  $nin: [null, ''] },
    // deletedAt: null
  };

  const totalToUpdate = await ProductModel.countDocuments(filter);
  
  if (totalToUpdate === 0) {
    console.log('✅ No products need description update');
    return;
  }

  const limit = testMode ? 5 : totalToUpdate;
  const batchSize = 1000;
  
  console.log(testMode ? '🧪 TEST MODE: First 5 products' : '🚀 FULL MODE: All products');
  console.log(`📦 Processing ${Math.min(limit, totalToUpdate)} products in batches of ${batchSize}`);
  
  let processed = 0;
  let updated = 0;
  
  while (processed < Math.min(limit, totalToUpdate)) {
    const currentBatchSize = Math.min(batchSize, limit - processed);
    const batchNum = Math.floor(processed / batchSize) + 1;
    const totalBatches = Math.ceil(Math.min(limit, totalToUpdate) / batchSize);
    
    console.log(`\n🔄 Processing Batch ${batchNum}/${totalBatches}`);
    
    // Get products for current batch
    const products = await ProductModel
      .find(filter)
      .select('_id productName displayName')
      .skip(processed)
      .limit(currentBatchSize);
    
    if (products.length === 0) break;
    
    console.log(`📋 Found ${products.length} products in this batch`);
    
    // Prepare bulk operations
    const bulkOps = products.map(product => ({
      updateOne: {
        filter: { _id: product._id },
        update: { $set: { description: product.displayName } }
      }
    }));
    
    // Execute bulk update
    try {
      const result = await ProductModel.bulkWrite(bulkOps);
      updated += result.modifiedCount;
      
      console.log(`✅ Batch ${batchNum} completed: ${result.modifiedCount}/${products.length} updated`);
      
      // Show examples in test mode
      if (testMode && products.length > 0) {
        console.log('📋 Examples:');
        products.slice(0, 2).forEach((product, index) => {
          console.log(`   ${index + 1}. "${product.productName}" -> "${product.displayName}"`);
        });
      }
      
    } catch (error) {
      console.error(`❌ Batch ${batchNum} failed:`, error.message);
    }
    
    processed += products.length;
    const remaining = Math.min(limit, totalToUpdate) - processed;
    console.log(`📊 Progress: ${processed}/${Math.min(limit, totalToUpdate)} | Remaining: ${remaining}`);
    
    // Small delay between batches
    if (remaining > 0) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
  
  console.log('\n' + '='.repeat(50));
  console.log('🏁 UPDATE SUMMARY');
  console.log(`✅ Total processed: ${processed}`);
  console.log(`✅ Total updated: ${updated}`);
  console.log(`📈 Success rate: ${processed > 0 ? ((updated / processed) * 100).toFixed(1) : 0}%`);
  
  if (testMode) {
    console.log('\n🧪 Test completed successfully!');
    console.log('💡 To update all products, change testMode to false in main function');
  }
}

async function main() {
  try {
    await connectToDatabase();
    await getTotalProductCount();
    await getProductsNeedingUpdate();
    
    console.log('\n' + '='.repeat(50));
    
    // Test mode - first 5 products
    // await updateProductDescriptions(true);
    
    // Full mode - uncomment below line to update all products
    await updateProductDescriptions(false);
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await mongoose.disconnect();
    console.log("\n🔌 Database connection closed");
  }
}

main().catch(console.error);
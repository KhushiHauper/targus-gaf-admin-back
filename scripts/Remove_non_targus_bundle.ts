import mongoose from 'mongoose';
import * as dotenv from 'dotenv';
import * as XLSX from 'xlsx';
import { Product, ProductSchema } from '../src/products/products.schema';

dotenv.config();

const ProductModel = mongoose.model(Product.name, ProductSchema, 'products');

// Deletion tracking
const deletionLog: any[] = [];
let totalDeleted = 0;
let totalProcessed = 0;
let notFoundCount = 0;
let skippedCount = 0;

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

// --- Function to read Excel file ---
function readExcelFile(filePath: string): any[] {
  try {
    console.log(`📂 Reading Excel file: ${filePath}`);
    
    // Read the Excel file
    const workbook = XLSX.readFile(filePath);
    
    // Get the first sheet
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    
    // Convert to JSON (header row will be used as keys)
    const jsonData = XLSX.utils.sheet_to_json(worksheet, { 
      header: 1, // Get raw array data
      defval: '' // Default value for empty cells
    });
    
    console.log(`📊 Total rows in Excel: ${jsonData.length}`);
    
    // Skip first 3 rows, start from 4th row (index 3)
    const dataRows = jsonData.slice(3);
    
    console.log(`✅ Data rows to process (skipping first 3 rows): ${dataRows.length}`);
    
    return dataRows;
    
  } catch (error) {
    console.error('❌ Error reading Excel file:', error);
    throw error;
  }
}

// --- Function to safely delete a product ---
async function deleteProduct(productId: string, productDetails: any, rowNumber: number): Promise<boolean> {
  try {
    console.log(`🗑️  Deleting product from Row ${rowNumber}:`);
    console.log(`   Product ID: ${productId}`);
    console.log(`   Brand: ${productDetails?.brand || 'N/A'}`);
    console.log(`   Model: ${productDetails?.model || 'N/A'}`);
    console.log(`   Display Name: ${productDetails?.displayName || 'N/A'}`);
    
    const result = await ProductModel.deleteOne({ _id: productId });
    
    if (result.deletedCount === 1) {
      console.log(`   ✅ Successfully deleted product: ${productId}`);
      
      // Log deletion
      deletionLog.push({
        rowNumber,
        productId,
        brand: productDetails?.brand,
        model: productDetails?.model,
        displayName: productDetails?.displayName,
        deletedAt: new Date()
      });
      
      totalDeleted++;
      return true;
    } else {
      console.log(`   ❌ Product not found in database: ${productId}`);
      notFoundCount++;
      return false;
    }
    
  } catch (error) {
    console.error(`   ❌ Error deleting product ${productId}:`, error);
    return false;
  }
}

// --- Main processing function ---
async function processExcelAndDeleteProducts(filePath: string, testMode: boolean = true) {
  try {
    console.log('\n🚀 PROCESSING EXCEL FILE FOR PRODUCT DELETION');
    console.log('=' .repeat(60));
    
    // Read Excel file
    const excelData = readExcelFile(filePath);
    
    if (excelData.length === 0) {
      console.log('⚠️  No data found in Excel file after skipping first 3 rows');
      return;
    }
    
    // In test mode, process only first 2 rows
    const rowsToProcess = testMode ? excelData.slice(0, 2) : excelData;
    
    console.log(`\n📋 Processing ${rowsToProcess.length} rows ${testMode ? '(TEST MODE - First 2 rows only)' : ''}`);
    console.log('─'.repeat(60));
    
    for (let i = 0; i < rowsToProcess.length; i++) {
      const row = rowsToProcess[i];
      const actualRowNumber = i + 4; // +4 because we skipped 3 rows and array is 0-indexed
      
      // First column (index 0) - Product ID
      const productId = row[0]?.toString().trim();
      
      // Last column - Status (Remove or not)
      const lastColumnIndex = row.length - 1;
      const status = row[lastColumnIndex]?.toString().trim().toLowerCase();
      
      console.log(`\n📍 Processing Row ${actualRowNumber}:`);
      console.log(`   Product ID: ${productId || 'EMPTY'}`);
      console.log(`   Status: ${status || 'EMPTY'}`);
      
      // Skip if no product ID
      if (!productId) {
        console.log(`   ⚠️  Skipped: No Product ID found`);
        skippedCount++;
        continue;
      }
      
      totalProcessed++;
      
      // Check if status is "remove"
      if (status === 'no') {
        console.log(`   🔍 Status is "No" - Finding product in database...`);
        
        try {
          // Find product in database
          const product = await ProductModel.findById(productId).lean();
          
          if (product) {
            console.log(`   ✅ Product found in database`);
            
            // Delete the product
            await deleteProduct(productId, product, actualRowNumber);
          } else {
            console.log(`   ❌ Product not found in database: ${productId}`);
            notFoundCount++;
          }
        } catch (error) {
          console.error(`   ❌ Error processing product ${productId}:`, error);
        }
        
        // Small delay for database stability
        await new Promise(resolve => setTimeout(resolve, 100));
        
      } else {
        console.log(`   ✅ Status is NOT "No" - Skipping deletion`);
        skippedCount++;
      }
    }
    
    return {
      totalProcessed,
      totalDeleted,
      notFoundCount,
      skippedCount,
      deletionLog
    };
    
  } catch (error) {
    console.error('❌ Error during Excel processing:', error);
    throw error;
  }
}

// --- Main runner ---
async function main() {
  console.log('🚀 EXCEL-BASED PRODUCT DELETION SCRIPT');
  console.log('📋 PROCESS:');
  console.log('   1. Connect to database');
  console.log('   2. Read Excel file (skip first 3 rows)');
  console.log('   3. Check first column for Product ID');
  console.log('   4. Check last column for "No" status');
  console.log('   5. Delete products marked as "No"');
  console.log('=' .repeat(60));
  
  // Configuration
  const EXCEL_FILE_PATH = './Remove_Bundles_2025-10-28_PD.xlsx'; // Change this to your Excel file path
  const TEST_MODE = false; // Set to false to process all rows
  
  try {
    // Connect to database
    await connectToDatabase();
    
    console.log(`\n📂 Excel file path: ${EXCEL_FILE_PATH}`);
    console.log(`🧪 Test mode: ${TEST_MODE ? 'ENABLED (First 2 rows only)' : 'DISABLED (All rows)'}`);
    
    if (TEST_MODE) {
      console.log('\n⚠️  TEST MODE: Processing only first 2 data rows');
      console.log('   Set TEST_MODE = false to process all rows');
    }
    
    const startTime = new Date();
    console.log(`\n🚀 Starting process at: ${startTime.toISOString()}`);
    
    // Main processing
    const results = await processExcelAndDeleteProducts(EXCEL_FILE_PATH, TEST_MODE);
    
    const endTime = new Date();
    const duration = Math.round((endTime.getTime() - startTime.getTime()) / 1000);
    
    console.log('\n' + '='.repeat(60));
    console.log('🏁 EXCEL PROCESSING COMPLETED!');
    console.log('=' .repeat(60));
    console.log(`📊 Total rows processed: ${results?.totalProcessed || 0}`);
    console.log(`✅ Products deleted: ${results?.totalDeleted || 0}`);
    console.log(`❌ Products not found: ${results?.notFoundCount || 0}`);
    console.log(`⏭️  Rows skipped (no "No" status): ${results?.skippedCount || 0}`);
    console.log(`⏱️  Total time: ${Math.floor(duration / 60)}m ${duration % 60}s`);
    
    if (deletionLog.length > 0) {
      console.log('\n📝 DELETION LOG:');
      deletionLog.forEach((log, index) => {
        console.log(`   ${index + 1}. Row ${log.rowNumber} - ${log.productId} - ${log.displayName || 'N/A'}`);
      });
    }
    
  } catch (error) {
    console.error('❌ Script failed:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\n🔌 Disconnected from MongoDB');
    console.log('✅ Script completed!');
  }
}

// Handle process termination gracefully
process.on('SIGINT', async () => {
  console.log('\n⚠️ Received SIGINT, gracefully shutting down...');
  console.log(`📊 Total deleted: ${totalDeleted} products before interruption`);
  
  if (deletionLog.length > 0) {
    console.log(`📋 Deletion records: ${deletionLog.length}`);
  }
  
  await mongoose.disconnect();
  process.exit(0);
});

// Run the script
main().catch(error => {
  console.error('❌ Script failed:', error);
  process.exit(1);
});
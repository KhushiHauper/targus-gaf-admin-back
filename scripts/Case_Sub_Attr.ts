import mongoose from 'mongoose';
import * as dotenv from 'dotenv';
import * as XLSX from 'xlsx';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { Translate } = require('@google-cloud/translate').v2;

import { Accessory, AccessorySchema } from '../src/accessory/accessory.schema';
import { Region, RegionSchema } from '../src/regions/regions.schema';
import { Language, LanguageSchema } from '../src/language/language.schema';

dotenv.config();

const AccessoryModel = mongoose.model(Accessory.name, AccessorySchema, 'accessories');
const RegionModel = mongoose.model(Region.name, RegionSchema, 'regions');
const LanguageModel = mongoose.model(Language.name, LanguageSchema, 'languages');

async function connectToDatabase(): Promise<void> {
  try {
    await mongoose.connect(process.env.DB as string);
    console.log("✅ Connected to MongoDB");
  } catch (error) {
    console.error("❌ Failed to connect to MongoDB:", error);
    throw error;
  }
}

async function translateAttributeValue(attributeValue: string): Promise<any[]> {
  const translate = new Translate({
    key: process.env.GOOGLE_TRANSLATION_KEY,
  });

  const translations = [];
  
  try {
    // Get all active languages
    const allLanguages = await LanguageModel
      .find({ deletedAt: null, isSelected: true })
      .select('languageCode languageName _id')
      .lean();

    console.log(`   🌐 Translating attribute value to ${allLanguages.length} languages...`);

    // Translate attribute value to all languages
    await Promise.all(
      allLanguages.map(async ({ languageName, languageCode, _id }) => {
        try {
          const [translatedValue] = await translate.translate(attributeValue, languageCode);
          
          translations.push({
            languageName: languageName,
            value: translatedValue,
            languageId: _id.toString(),
          });
          
          console.log(`     ✅ ${languageName} (${languageCode}): ${translatedValue}`);
        } catch (error) {
          console.error(`     ❌ Translation failed for ${languageCode}:`, error);
          // Fallback to original value if translation fails
          translations.push({
            languageName: languageName,
            value: attributeValue,
            languageId: _id,
          });
        }
      }),
    );
  } catch (error) {
    console.error('❌ Error during translation process:', error);
    // Return empty array if translation setup fails
    return [];
  }

  return translations;
}

async function readExcelFile() {
  const filePath = './Case_Accessory_Update_2025-09-26.xlsx';
  
  try {
    // Excel file load karo
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];

    console.log(`📊 Reading sheet: ${sheetName}`);

    // Sheet ko JSON me convert karo
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 }) as any[][];

    // Row 3 aur 4 (skip first 2)
    const targetRows = rows.slice(2);

    console.log(`🔍 Processing ${targetRows.length} rows...`);

    for (let i = 0; i < targetRows.length; i++) {
      const row = targetRows[i];
      const colA = row[0]; // Column A - regionName
      const colB = row[1]; // Column B - modelNumber
      const colF = row[5]; // Column F - Case Subcategory value
      const rowNumber = i + 3;

      console.log(`\nRow ${rowNumber} => A: ${colA}, B: ${colB}, F: ${colF}`);

      // Check if both columns have values
      if (!colA || !colB) {
        console.log(`   ⚠️  Skipping row - Missing values (A: ${colA}, B: ${colB})`);
        continue;
      }

      // Check if colF has value
      if (!colF) {
        console.log(`   ⚠️  Warning - Column F (Case Subcategory) is empty for row ${rowNumber}`);
      }

      try {
        // Column A se Region find karo
        console.log(`   🔍 Finding region with regionName: ${colA}`);
        const region = await RegionModel.findOne({ regionName: colA }).lean();
        
        if (!region) {
          console.log(`   ❌ No region found for regionName: ${colA}`);
          continue;
        }
        console.log(`   ✅ Region found _id: ${region._id}`);

        // Ab combined search karo: modelNumber aur region dono conditions
        console.log(`   🔍 Finding accessory with modelNumber: ${colB} AND region: ${region._id}`);
        const accessory = await AccessoryModel.findOne({ 
          modelNumber: colB,
          regions: region._id
        }).lean();
        
        if (!accessory) {
          console.log(`   ❌ No accessory found with modelNumber: ${colB} AND region: ${region._id}`);
          
          // Optional: Check if accessory exists but without this region
          const accessoryWithoutRegion = await AccessoryModel.findOne({ modelNumber: colB }).lean();
          if (accessoryWithoutRegion) {
            console.log(`   ℹ️  Accessory with modelNumber: ${colB} exists but doesn't have region: ${region.regionName}`);
            console.log(`   📋 Current regions in accessory:`, accessoryWithoutRegion.regions);
          }
          continue;
        }

        // Match found!
        console.log(`\n   🎯 PERFECT MATCH FOUND FOR ROW ${rowNumber}:`);
        console.log(`   📍 Region: ${region.regionName} (ID: ${region._id})`);
        console.log(`   📦 Accessory: ${accessory.modelNumber} (ID: ${accessory._id})`);
        console.log(`   ✅ Accessory contains the specified region in its regions array`);
        
        // Now add the new attribute if colF has value
        if (colF) {
          console.log(`   🔧 Adding new attribute "Case Subcategory" with value: ${colF}`);
          
          // Translate the attribute value
          console.log(`   🌐 Starting translation process...`);
          const translations = await translateAttributeValue(colF.toString());
          
          // Check if attribute already exists
          const existingAttributeIndex = accessory.attributes?.findIndex(
            attr => attr.attributeName === "Case Subcategory"
          );

          const newAttribute = {
            attributeName: "Case Subcategory",
            value: colF.toString(),
            unit: {
              _id: "68d66ee45e4db54bc9cd9704",
              name: "Inch"
            },
            translations: translations // Add translations here
          };

          let updateResult;
          
          if (existingAttributeIndex !== undefined && existingAttributeIndex >= 0) {
            // Update existing attribute
            console.log(`   🔄 Updating existing "Case Subcategory" attribute with translations...`);
            updateResult = await AccessoryModel.updateOne(
              { _id: accessory._id },
              { 
                $set: { 
                  [`attributes.${existingAttributeIndex}`]: newAttribute 
                }
              }
            );
          } else {
            // Add new attribute
            console.log(`   ➕ Adding new "Case Subcategory" attribute with translations...`);
            updateResult = await AccessoryModel.updateOne(
              { _id: accessory._id },
              { 
                $push: { 
                  attributes: newAttribute
                }
              }
            );
          }

          if (updateResult.modifiedCount > 0) {
            console.log(`   ✅ Successfully updated accessory ${accessory._id}`);
            console.log(`   📝 Added/Updated attribute: Case Subcategory = ${colF}`);
            console.log(`   🌐 Added translations for ${translations.length} languages`);
          } else {
            console.log(`   ⚠️  No changes made to accessory ${accessory._id}`);
          }
        } else {
          console.log(`   ⚠️  Skipping attribute addition - Column F is empty`);
        }
        
        // Optional: Show complete accessory object
        // console.log(`   📦 Full Accessory:`, accessory);

      } catch (error) {
        console.log(`   ❌ Database error for row ${rowNumber}:`, error);
      }
    }

  } catch (error) {
    console.error('❌ Error reading Excel file:', error);
    throw error;
  }
}

async function main(): Promise<void> {
  const startTime = Date.now();
  
  try {
    console.log('🚀 Starting region and accessory lookup process with translation support...');
    await connectToDatabase();
    
    await readExcelFile();
    
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`\n⏱️  Process completed in ${duration} seconds`);
    
  } catch (error) {
    console.error('❌ Process failed:', error);
    process.exit(1);
  } finally {
    try {
      await mongoose.disconnect();
      console.log("\n🔌 Database connection closed");
    } catch (error) {
      console.error('❌ Error closing database connection:', error);
    }
  }
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Process interrupted...');
  try {
    await mongoose.disconnect();
  } catch (error) {
    console.error('❌ Error during cleanup:', error);
  }
  process.exit(0);
});

// Call main function at the end
main().catch(console.error);
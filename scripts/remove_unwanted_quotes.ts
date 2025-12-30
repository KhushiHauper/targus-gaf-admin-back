import mongoose from 'mongoose';
require('dotenv').config();
import { AccessorySchema } from '../src/accessory/accessory.schema';

const Product = mongoose.model('product', AccessorySchema);

async function connectToDatabase() {
  try {
    await mongoose.connect(process.env.DB);
    console.log('Connected to MongoDB');
  } catch (error) {
    console.error('Failed to connect to MongoDB:', error);
  }
}

function sanitizeField(value?: string): string | undefined {
  if (!value) return value;

  let cleaned = value.trim();

  //  Replace triple quotes with one double quote
  cleaned = cleaned.replace(/"""/g, '"');

  //  Replace double double-quotes with one double quote
  cleaned = cleaned.replace(/""/g, '"');

  return cleaned;
}

async function seedData() {
  try {
    const bulkOps: any[] = [];
    const batchSize = 1000;

    //  Fetch ONLY records with bad quotes in required fields
    const docs = await Product.find(
      {
        $or: [
          { accessoryName: { $regex: '""' } },
          { accessoryName: { $regex: '"""' } },
          { description: { $regex: '""' } },
          { description: { $regex: '"""' } },
          { modelNumber: { $regex: '""' } },
          { modelNumber: { $regex: '"""' } },
          { model: { $regex: '""' } },
          { model: { $regex: '"""' } },
          { 'attributes.value': { $regex: '""' } },
          { 'attributes.value': { $regex: '"""' } },
        ]
      },
      {
        _id: 1,
        accessoryName: 1,
        description: 1,
        modelNumber: 1,
        model: 1,
        attributes: 1
      }
    )
      .sort({ _id: 1 })
      //.limit(2)
      .lean();

    console.log(`Found ${docs.length} records to update.`);

    let count = 0;
    for (const doc of docs) {
      if (!doc) continue;

      console.log(`Processing record: ${doc._id}`);

      const updatedAccessoryName = sanitizeField(doc.accessoryName);
      const updatedDescription = sanitizeField(doc.description);
      const updatedModelNumber = sanitizeField(doc.modelNumber);
      const updatedModel = sanitizeField(doc.model);

      //  Clean Display diagonal attribute value if exists
      let updatedAttributes = doc.attributes;
      if (Array.isArray(doc.attributes)) {
        updatedAttributes = doc.attributes.map((attr: any) => {
          if (
            attr.attributeName === 'Display diagonal' &&
            typeof attr.value === 'string'
          ) {
            const cleanedValue = sanitizeField(attr.value);
            if (cleanedValue !== attr.value) {
              console.log(
                `   ↳ Updated "Display diagonal" value: "${attr.value}" → "${cleanedValue}"`
              );
              return { ...attr, value: cleanedValue };
            }
          }
          return attr;
        });
      }

      //  Skip if nothing changed
      if (
        updatedAccessoryName === doc.accessoryName &&
        updatedDescription === doc.description &&
        updatedModelNumber === doc.modelNumber &&
        updatedModel === doc.model &&
        JSON.stringify(updatedAttributes) === JSON.stringify(doc.attributes)
      ) {
        continue;
      }

      bulkOps.push({
        updateOne: {
          filter: { _id: doc._id },
          update: {
            ...(updatedAccessoryName ? { accessoryName: updatedAccessoryName } : {}),
            ...(updatedDescription ? { description: updatedDescription } : {}),
            ...(updatedModelNumber ? { modelNumber: updatedModelNumber } : {}),
            ...(updatedModel ? { model: updatedModel } : {}),
            ...(updatedAttributes ? { attributes: updatedAttributes } : {})
          }
        }
      });

      //  Execute in batches
      if (bulkOps.length >= batchSize) {
        await Product.bulkWrite(bulkOps);
        count += bulkOps.length;
        console.log(` Updated ${count} records so far...\n---------------------------------------------\n`);
        bulkOps.length = 0;
      }
    }

    //  Final batch execution
    if (bulkOps.length > 0) {
      await Product.bulkWrite(bulkOps);
      count += bulkOps.length;
      console.log(` Updated final ${bulkOps.length} records.\n---------------------------------------------\n`);
    }

    console.log(" Seeding Completed Successfully.");
  } catch (error) {
    console.error(" Error processing records:", error);
  }
}

async function runSeeder() {
  await connectToDatabase();
  await seedData();
  await mongoose.disconnect();
  console.log("Disconnected from MongoDB.");
}

runSeeder();

import mongoose from 'mongoose';
import { RegionSchema } from '../regions/regions.schema';
require('dotenv').config();


const Region = mongoose.model('region', RegionSchema);

async function connectToDatabase() {
  try {
    await mongoose.connect(process.env.DB);
    console.log('Connected to MongoDB');
  } catch (error) {
    console.error('Failed to connect to MongoDB:', error);
  }
}

async function addFieldsToDocument() {
    try {
      // Update all documents, setting `isNeutral` field to `false`
      const result = await Region.updateMany(
        {}, // Match all documents
        { $set: { isNeutral: false } } // Set `isNeutral` to false
      );
  
      console.log(`${result.matchedCount} documents matched`);
      console.log(`${result.modifiedCount} documents updated with isNeutral: false`);
      
    } catch (error) {
      console.error('Failed to update documents:', error);
    }
  }
  async function addCoordinatesToDocument() {
    try {
      // Find all regions with latitude and longitude fields
      const regions = await Region.find({
        latitude: { $exists: true },
        longitude: { $exists: true }
      });
  
      for (const region of regions) {
        // Create a coordinates array with latitude and longitude
        const coordinates = [{ latitude: region.latitude, longitude: region.longitude }];
  
        // Update the document with the new coordinates array
        await Region.updateOne(
          { _id: region._id },
          { $set: { coordinates: coordinates } }
        );
        
        console.log(`Region ${region._id} updated with coordinates`);
      }
    } catch (error) {
      console.error('Failed to update documents with coordinates:', error);
    }
  }

async function runSeeder() {
  await connectToDatabase();
  // await addFieldsToDocument();
  await addCoordinatesToDocument();
  mongoose.disconnect();
}

runSeeder();

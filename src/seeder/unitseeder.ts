import mongoose from 'mongoose';
import { UnitSchema } from '../units/units.schema';
require('dotenv').config();
const convert = require('convert-units');

const Unit = mongoose.model('unit', UnitSchema);

async function connectToDatabase() {
  try {
    await mongoose.connect(process.env.DB);
    console.log('Connected to MongoDB');
  } catch (error) {
    console.error('Failed to connect to MongoDB:', error);
  }
}

async function seedData() {
  try {
    const count = await Unit.countDocuments();
    if (count === 0) {
      const units = convert().list();
      for (const unit of units) {
        let obj = {
          name: unit.singular,
          symbol: unit.abbr,
          unitType: unit.measure,
          isCustom: false,
        };
        const seedUnit = new Unit(obj);
        await seedUnit.save();
      }
      console.log('Units seed done');
    } else {
      console.log('Data already exists in the database. Skipping seeding.');
    }
  } catch (error) {
    console.error('Failed to seed data:', error);
  }
}

async function runSeeder() {
  await connectToDatabase();
  await seedData();
  mongoose.disconnect();
}

runSeeder();

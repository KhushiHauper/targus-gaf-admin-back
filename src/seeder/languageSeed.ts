import * as mongoose from 'mongoose';
import { LanguageSchema } from '../language/language.schema';
require('dotenv').config();

const Language = mongoose.model('language', LanguageSchema);
const { Translate } = require('@google-cloud/translate').v2;

async function connectToDatabase() {
  try {
    await mongoose.connect(process.env.DB);
    console.log('Connected to MongoDB');
  } catch (error) {
    console.error('Failed to connect to MongoDB:', error);
  }
}

function alternateCharactersToCapital(str: string) {
  if (!str) {
    return;
  }
  var result = '';

  for (var i = 0; i < str.length; i++) {
    if (i % 2 === 0) {
      result += str.charAt(i).toUpperCase();
    } else {
      result += str.charAt(i);
    }
  }

  return result;
}

async function fetchAndSaveLanguages() {
  try {
    const count = await Language.countDocuments();

    if (count == 0) {
      const translate = new Translate({
        key: 'AIzaSyDP6z1E94KgG-CUtCXP7oV-kAAVpq1YjV0',
      });

      const [languages] = await translate.getLanguages();

      // Iterate through the languages and retrieve code and name
      for (const language of languages) {
        const [translation] = await translate.translate(
          language.name == 'Hindi'
            ? alternateCharactersToCapital(language.name)
            : language.name,
          language.code,
        );
        const languageData = {
          languageName: language.name,
          languageCode: language.code,
          languageNativeName: translation,
        };
        const seedLanguage = new Language(languageData);
        await seedLanguage.save();
        console.log(`Language "${language.name}" saved to the database`);
      }
    } else {
      console.log('Data already exists in the database. Skipping seeding.');
    }
  } catch (error) {
    console.log('error', error);
  }
}

async function runSeeder() {
  await connectToDatabase();
  await fetchAndSaveLanguages();
  mongoose.disconnect();
}

runSeeder();

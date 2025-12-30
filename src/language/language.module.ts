import { Module, forwardRef } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Language, LanguageSchema } from './language.schema';
import { LanguageController } from './language.controller';
import { LanguageService } from './language.service';
import { TranslationsModule } from 'src/translations/translations.module';
import {
  Translation,
  TranslationSchema,
} from 'src/translations/translations.schema';
import {
  subcategory,
  subcategorySchema,
} from 'src/subcategories/subcategories.schema';
import { Accessory, AccessorySchema } from 'src/accessory/accessory.schema';
import { Product, ProductSchema } from 'src/products/products.schema';
import { Quiz, QuizSchema } from 'src/quiz/quiz.schema';
import { Attribute, AttributeSchema } from 'src/attributes/attributes.schema';
import { Region, RegionSchema } from 'src/regions/regions.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Language.name, schema: LanguageSchema },
      { name: Accessory.name, schema: AccessorySchema },
      { name: Quiz.name, schema: QuizSchema },
      { name: Attribute.name, schema: AttributeSchema },
    ]),
    MongooseModule.forFeature([
      { name: subcategory.name, schema: subcategorySchema },
    ]),
    MongooseModule.forFeature([{ name: Region.name, schema: RegionSchema }]),
    MongooseModule.forFeature([
      { name: 'seederLanguage', schema: LanguageSchema },
    ]),
    MongooseModule.forFeature([
      { name: Translation.name, schema: TranslationSchema },
    ]),
    MongooseModule.forFeature([{ name: Product.name, schema: ProductSchema }]),
    forwardRef(() => TranslationsModule),
  ],
  controllers: [LanguageController],
  providers: [Language, LanguageService],
  exports: [Language, MongooseModule],
})
export class LangueageModule {}

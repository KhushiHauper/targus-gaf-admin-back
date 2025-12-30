import { Module } from '@nestjs/common';
import { AttributesService } from './attributes.service';
import { AttributesController } from './attributes.controller';
import { MongooseModule } from '@nestjs/mongoose';
import { Attribute, AttributeSchema } from './attributes.schema';
import {
  subcategory,
  subcategorySchema,
} from 'src/subcategories/subcategories.schema';
import { Language, LanguageSchema } from 'src/language/language.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Attribute.name, schema: AttributeSchema },
      { name: subcategory.name, schema: subcategorySchema },
      { name: Language.name, schema: LanguageSchema },
    ]),
  ],
  providers: [AttributesService],
  controllers: [AttributesController],
})
export class AttributesModule {}

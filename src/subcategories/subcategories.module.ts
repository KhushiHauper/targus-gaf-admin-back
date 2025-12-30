import { Module } from '@nestjs/common';
import { SubcategoriesService } from './subcategories.service';
import { SubcategoriesController } from './subcategories.controller';
import { MongooseModule } from '@nestjs/mongoose';
import { subcategory, subcategorySchema } from './subcategories.schema';
import { Category, CategorySchema } from '.././categories/categories.schema';
import { Accessory, AccessorySchema } from '.././accessory/accessory.schema';
import { MulterModule } from '@nestjs/platform-express';
import { Quiz, QuizSchema } from 'src/quiz/quiz.schema';
import { Language, LanguageSchema } from 'src/language/language.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: subcategory.name, schema: subcategorySchema },
      { name: Language.name, schema: LanguageSchema },
    ]),
    MulterModule.register({
      dest: './uploads', // specify the directory where the uploaded files will be stored
    }),
    MongooseModule.forFeature([
      { name: Category.name, schema: CategorySchema },
    ]),
    MongooseModule.forFeature([
      { name: Accessory.name, schema: AccessorySchema },
    ]),
    MongooseModule.forFeature([{ name: Quiz.name, schema: QuizSchema }]),
  ],
  providers: [SubcategoriesService],
  controllers: [SubcategoriesController],
})
export class SubcategoriesModule {}

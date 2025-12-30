import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ProductcronjobService } from './productcronjob.service';
import { ProductcronjobController } from './productcronjob.controller';
import { ProductCronJob, ProductCronJobSchema } from './productcronjob.schema';
import { Product, ProductSchema } from 'src/products/products.schema';
import { subcategory, subcategorySchema } from 'src/subcategories/subcategories.schema';
import { Language, LanguageSchema } from 'src/language/language.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ProductCronJob.name, schema: ProductCronJobSchema },
    ]),
    MongooseModule.forFeature([{ name: Product.name, schema: ProductSchema }]),
    MongooseModule.forFeature([
      { name: subcategory.name, schema: subcategorySchema },
      { name: Language.name, schema: LanguageSchema },
      
    ]),
  ],
  
  controllers: [ProductcronjobController],
  providers: [ProductcronjobService],
})
export class ProductcronjobModule {}

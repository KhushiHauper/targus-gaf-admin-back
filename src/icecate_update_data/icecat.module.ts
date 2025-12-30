import { Module } from '@nestjs/common';
// import { ProductsService } from 'src/products/products.service';
import { IcecatService} from './icecat.service'
import { IcecatController } from './icecat.controller';
import { MulterModule } from '@nestjs/platform-express';
import { Icecat, IcecatSchema } from './icecat.schema';
import { Product, ProductSchema } from 'src/products/products.schema';
import { Region, RegionSchema } from 'src/regions/regions.schema';
import { MongooseModule } from '@nestjs/mongoose';
import { Accessory, AccessorySchema } from 'src/accessory/accessory.schema';
import { Retailer, RetailerSchema } from 'src/retailers/retailers.schema';
import {
  subcategory,
  subcategorySchema,
} from 'src/subcategories/subcategories.schema';
import { Language, LanguageSchema } from 'src/language/language.schema';
import { Pages, PagesSchema } from 'src/pages/pages.schema';
import { ProductsService } from 'src/products/products.service';
import { AccessoryService } from 'src/accessory/accessory.service';
import { Category, CategorySchema } from '.././categories/categories.schema';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Icecat.name, schema: IcecatSchema }]),
  MongooseModule.forFeature([{ name: Product.name, schema: ProductSchema }]),
    MongooseModule.forFeature([
      { name: Region.name, schema: RegionSchema },
      { name: Retailer.name, schema: RetailerSchema },
      { name: Pages.name, schema: PagesSchema },
    ]),
    MongooseModule.forFeature([
      { name: Accessory.name, schema: AccessorySchema },
    ]),
    MongooseModule.forFeature([
      { name: subcategory.name, schema: subcategorySchema },
      { name: Language.name, schema: LanguageSchema },
       { name: Category.name, schema: CategorySchema },
    ]),
    MulterModule.register({
      dest: './uploads', // specify the directory where the uploaded files will be stored
    }),
  ],
 
  providers: [IcecatService],
  controllers: [IcecatController],
//   exports: [IcecatService], // Add this line to export the ProductsService
})
export class IcecatModule {}




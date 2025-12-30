import { Module } from '@nestjs/common';
import { AccessoryController } from './accessory.controller';
import { AccessoryService } from './accessory.service';
import { MongooseModule } from '@nestjs/mongoose';
import { Accessory, AccessorySchema } from './accessory.schema';
import { MulterModule } from '@nestjs/platform-express';
import { ProductsModule } from 'src/products/products.module';
import { Product, ProductSchema } from 'src/products/products.schema';
import {
  subcategory,
  subcategorySchema,
} from 'src/subcategories/subcategories.schema';
import { Language, LanguageSchema } from 'src/language/language.schema';
import { Region, RegionSchema } from 'src/regions/regions.schema';
import { Retailer, RetailerSchema } from 'src/retailers/retailers.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Accessory.name, schema: AccessorySchema },
      { name: Language.name, schema: LanguageSchema },
      { name: Region.name, schema: RegionSchema },
      { name: Retailer.name, schema: RetailerSchema },
    ]),
    MongooseModule.forFeature([
      { name: subcategory.name, schema: subcategorySchema },
    ]),
    MongooseModule.forFeature([{ name: Product.name, schema: ProductSchema }]),
    MulterModule.register({
      dest: './uploads', // specify the directory where the uploaded files will be stored
    }),
    ProductsModule,
  ],
  controllers: [AccessoryController],
  providers: [AccessoryService],
})
export class AccessoryModule {}

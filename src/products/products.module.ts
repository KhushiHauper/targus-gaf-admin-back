import { Module } from '@nestjs/common';
import { ProductsService } from './products.service';
import { ProductsController } from './products.controller';
import { MulterModule } from '@nestjs/platform-express';
import { Product, ProductSchema } from './products.schema';
import { Region, RegionSchema } from 'src/regions/regions.schema';
import { MongooseModule } from '@nestjs/mongoose';
import { Accessory, AccessorySchema } from 'src/accessory/accessory.schema';
import { Retailer, RetailerSchema } from 'src/retailers/retailers.schema';
import { Master , MasterSchema } from 'src/master/master.schema';
import { Unit, UnitSchema } from 'src/units/units.schema';
import {
  subcategory,
  subcategorySchema,
} from 'src/subcategories/subcategories.schema';
import { Language, LanguageSchema } from 'src/language/language.schema';
import { Pages, PagesSchema } from 'src/pages/pages.schema';
import { AccessoryService } from 'src/accessory/accessory.service';
import { EmailService } from 'src/services/updateproduct_email.service';
import { ConfigModule } from '@nestjs/config';
@Module({
  imports: [
     ConfigModule,
    MongooseModule.forFeature([{ name: Product.name, schema: ProductSchema }]),
    MongooseModule.forFeature([
      { name: Region.name, schema: RegionSchema },
      { name: Retailer.name, schema: RetailerSchema },
      { name: Pages.name, schema: PagesSchema },
      {name : Master.name , schema: MasterSchema },
       { name: Unit.name, schema: UnitSchema },
    ]),
    MongooseModule.forFeature([
      { name: Accessory.name, schema: AccessorySchema },
    ]),
    MongooseModule.forFeature([
      { name: subcategory.name, schema: subcategorySchema },
      { name: Language.name, schema: LanguageSchema },
    ]),
    MulterModule.register({
      dest: './uploads', // specify the directory where the uploaded files will be stored
    }),
  ],
 
  providers: [ProductsService, AccessoryService,   EmailService],
  controllers: [ProductsController],
  exports: [ProductsService ,   EmailService], // Add this line to export the ProductsService
})
export class ProductsModule {}

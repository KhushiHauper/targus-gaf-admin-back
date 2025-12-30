import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CompatibleService } from './compatible.service';
import { CompatibleController } from './compatible.controller';
import { Accessory, AccessorySchema } from 'src/accessory/accessory.schema';
import { Product, ProductSchema } from 'src/products/products.schema';
import { Region, RegionSchema } from 'src/regions/regions.schema';
import { subcategory, subcategorySchema } from 'src/subcategories/subcategories.schema';

@Module({
  imports: [
      MongooseModule.forFeature([
        { name: Accessory.name, schema: AccessorySchema },
        { name: Product.name, schema: ProductSchema },
        { name: Region.name, schema: RegionSchema },
        { name: subcategory.name, schema: subcategorySchema }
      ])
    ],
  controllers: [CompatibleController],
  providers: [CompatibleService]
})
export class CompatibleModule {}
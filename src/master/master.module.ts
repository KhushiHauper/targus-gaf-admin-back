import { Module } from '@nestjs/common';
import { MasterService } from './master.service';
import { MasterController } from './master.controller';
import { MongooseModule } from '@nestjs/mongoose';
import { Master, MasterSchema } from './master.schema';
import { Product, ProductSchema } from '../products/products.schema';
@Module({
  imports: [
    MongooseModule.forFeature([
        { name: Master.name, schema: MasterSchema },
        { name: Product.name, schema: ProductSchema },

    ]),
  ],
  providers: [MasterService],
  controllers: [MasterController],
  exports: [MasterService], // Exporting in case you use this service elsewhere
})
export class MasterModule {}

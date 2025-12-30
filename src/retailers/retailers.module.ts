import { Module } from '@nestjs/common';
import { RetailersController } from './retailers.controller';
import { RetailersService } from './retailers.service';
import { Retailer, RetailerSchema } from 'src/retailers/retailers.schema';
import {
  RetailerData,
  RetailerDataSchema,
} from 'src/retailers/retailerData.schema';
import { MongooseModule } from '@nestjs/mongoose';
import { Accessory, AccessorySchema } from 'src/accessory/accessory.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Retailer.name, schema: RetailerSchema },
      { name: Accessory.name, schema: AccessorySchema },
      { name: RetailerData.name, schema: RetailerDataSchema },
    ]),
  ],
  controllers: [RetailersController],
  providers: [RetailersService],
})
export class RetailersModule {}

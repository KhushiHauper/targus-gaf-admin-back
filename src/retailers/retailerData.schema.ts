import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type RetailerDataDocument = RetailerData & Document;

@Schema({ timestamps: true })
export class RetailerData {
  @Prop({ type: Types.ObjectId, ref: 'Retailer', default: null })
  retailerId: Types.ObjectId;

  @Prop({ type: Object }) retailerData: object;

  @Prop({ default: 'active' }) // Add this field
  statusForRetailer: string;
}

export const RetailerDataSchema = SchemaFactory.createForClass(RetailerData);

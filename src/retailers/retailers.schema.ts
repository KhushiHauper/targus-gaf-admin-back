// retailer.schema.ts

import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type RetailerDocument = Retailer & Document;

@Schema({ timestamps: true })
export class Retailer {
  @Prop({ required: true })
  retailerName: string;

  @Prop({ type: Types.ObjectId, ref: 'Region', default: null })
  retailerRegion: Types.ObjectId;

  @Prop({ required: true })
  retailerFrontendUrl: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  lastmodifiedby: Types.ObjectId;

  @Prop({ default: 'active' })
  status: string;

  @Prop({ default: false }) // Add this field
  isElasticSearch: boolean;

  @Prop({ default: false }) // Add this field
  isFeed: boolean;

  @Prop({ default: false }) // Add this field
  showRetailerPricing: boolean;

  @Prop({ default: false })
  ignoreNumberInModel: boolean;

  @Prop({ type: Object }) searchConfiguration: object;

  @Prop({ type: Object }) feedConfiguration: object;
}

export const RetailerSchema = SchemaFactory.createForClass(Retailer);

import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { formatDate } from '../services/common.services';

export type RegionDocument = Region & Document;

export type Typecoordinates = {
  latitude:string,
  longittude:string
}

@Schema({
  timestamps: true,
  toJSON: {
    transform: function (_, ret) {
      ret.id = ret._id;
      delete ret._id;
      ret.createdAt = formatDate(ret.createdAt);
      ret.updatedAt = formatDate(ret.updatedAt);
      return ret;
    },
  },
})
export class Region {
  @Prop({ required: true })
  regionName: string;

  @Prop({ required: true })
  regionUrl: string;

  @Prop({ type: [{ type: Types.ObjectId, ref: 'Language', default: null }] })
  language: Types.ObjectId[]; // Array of language IDs

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  createdBy: Types.ObjectId;

  @Prop({ required: true, default: 'active' })
  status: string;

  @Prop({ default: null })
  shopify_shop: string;

  @Prop({ default: null })
  shopify_api_access_token: string;

  @Prop({ default: false })
  isDefault: boolean;

  @Prop({ default: false })
  isNeutral: boolean;

  @Prop()
  notes: [];

  @Prop()
  longitude: string;

  @Prop()
  latitude: string;


  @Prop()
  coordinates:Typecoordinates[]

  @Prop()
  contactUsNumber: string;

  @Prop()
  contactUsNumberNZ: string;

  @Prop()
  regionalContacts: [];
}

export const RegionSchema = SchemaFactory.createForClass(Region);

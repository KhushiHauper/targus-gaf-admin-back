// lead.schema.ts

import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { formatDate } from 'src/services/common.services';

export type LeadDocument = Lead & Document;

@Schema({
  timestamps: true,
  toJSON: {
    transform: function (_, ret) {
      ret.createdAt = formatDate(ret.createdAt);
      ret.updatedAt = formatDate(ret.updatedAt);
      return ret;
    },
  },
})
export class Lead {
  @Prop({ required: true })
  fullName: string;

  @Prop({ required: true })
  email: string;

  @Prop({ required: true })
  phone: string;

  @Prop({ required: true })
  address: string;

  @Prop()
  suburb?: string;

  @Prop()
  postCode?: string;

  @Prop({ required: true })
  country: string;

  @Prop({ required: true })
  state: string;

  @Prop()
  message?: string;

  @Prop()
  newsletter?: boolean;

  @Prop({ type: Types.ObjectId, ref: 'Region', default: null })
  region: Types.ObjectId;
}

export const LeadSchema = SchemaFactory.createForClass(Lead);

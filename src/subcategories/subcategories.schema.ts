import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { formatDate } from '../services/common.services';
import { Attribute } from 'src/attributes/attributes.schema';

export type subcategoryDocument = Attribute & Document;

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
export class subcategory {
  @Prop({
    required: true,
    unique: true,
    get: (value: string) => value.toLowerCase(), // Transform to lowercase when getting the value
    set: (value: string) => value.toLowerCase(), // Transform to lowercase when setting the value
  })
  subcategoryName: string;

  @Prop({ type: [{ type: Types.ObjectId, ref: 'Attribute' }] })
  supportedAttributes: Attribute[];

  @Prop({ required: true })
  description: string;

  @Prop()
  subcategoryImage: string;

  @Prop()
  subcategoryImageURL: string; // new field for image URL

  @Prop()
  notes: [];

  @Prop()
  compatibility: [];

  @Prop([{ attributeName: String, value: [String] }])
  filteredAttribute: Array<{ attributeName: string; value: string[] }>;

  @Prop()
  translations: [];

  @Prop({ type: Date, default: null })
  deletedAt: Date;

  @Prop({ type: Boolean, default: false })
  isProductSubcategory: boolean;

  @Prop({ type: Boolean, default: false })
  isShowFit: boolean;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  lastmodifiedby: Types.ObjectId;
}

export const subcategorySchema = SchemaFactory.createForClass(subcategory);

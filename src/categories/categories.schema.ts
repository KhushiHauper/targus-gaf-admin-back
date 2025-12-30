import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { formatDate } from '../services/common.services';
import { Attribute } from 'src/attributes/attributes.schema';
import { subcategory } from 'src/subcategories/subcategories.schema';

export type CategoryDocument = Attribute & Document;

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
export class Category {
  @Prop({
    required: true,
    unique: true,
    get: (value: string) => value.toLowerCase(), // Transform to lowercase when getting the value
    set: (value: string) => value.toLowerCase(), // Transform to lowercase when setting the value
  })
  categoryName: string;

  @Prop({ type: [{ type: Types.ObjectId, ref: 'subcategory' }] })
  subcategory: subcategory[];

  @Prop()
  notes: [];

  @Prop({ type: Date, default: null })
  deletedAt: Date;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  lastmodifiedby: Types.ObjectId;
}

export const CategorySchema = SchemaFactory.createForClass(Category);

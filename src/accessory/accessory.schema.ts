import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';
import { Region } from 'src/regions/regions.schema';
import { Retailer } from 'src/retailers/retailers.schema';
import { formatDate } from 'src/services/common.services';
import { Category } from 'src/categories/categories.schema';
import { subcategory } from 'src/subcategories/subcategories.schema';

export type AccessoryDocument = Accessory & Document;

@Schema({
  timestamps: true,
  toJSON: {
    virtuals: true, // Include virtual properties in the JSON output
    transform: function (_, ret) {
      ret.id = ret._id;
      delete ret._id;
      ret.createdAt = formatDate(ret.createdAt);
      ret.updatedAt = formatDate(ret.updatedAt);
      return ret;
    },
  },
})
export class Accessory {
  @Prop({ required: true })
  accessoryName: string;

  @Prop({ required: true })
  description: string;

  @Prop({ type: [{ type: MongooseSchema.Types.ObjectId, ref: 'Region' }] })
  regions: Region[];

  @Prop({ type: [{ type: String }] })
  accessoryImages: string[];

  @Prop({ type: [{ type: String }] })
  accessoryImagesURL: string[];

  @Prop({ type: String, default: null })
  brand: string;

  @Prop({ type: String, default: null })
  model: string;

  @Prop({ type: String, default: null })
  modelNumber: string;

  @Prop({ type: String, default: null })
  sku: string;

  @Prop({ type: String, default: null })
  manufacturerPartNumber: string;

  @Prop({ type: String, default: null })
  warranty: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'Category',
    required: true,
  })
  category: Category;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'subcategory',
    required: true,
  })
  subcategory: subcategory;

  @Prop([{ attributeName: String, value: String, unit: {}, translations: [] }])
  attributes: Array<{
    attributeName: string;
    value: string;
    unit: object;
    translations: [];
  }>;

  @Prop({ default: 'active' })
  status: string;

  @Prop({ type: Date, default: null })
  deletedAt: Date;

  @Prop({
    type: [{ type: Object }],
    default: [],
  })
  storeMappedProduct: Record<string, any>[];

  @Prop()
  translations: [];

  @Prop()
  compatibilityNotes: [{
  name: { type: String },
  id: { type: String }
}];

  @Prop([
    {
      retailerId: { type: MongooseSchema.Types.ObjectId, ref: 'Retailer' },
      model: String,
      link: String,
      status: Boolean,
      price: String,
    },
  ])
  retailers: Array<{
    retailerId: Retailer;
    model: string;
    link: string;
    status: boolean;
    price: string;
  }>;
}

export const AccessorySchema = SchemaFactory.createForClass(Accessory);

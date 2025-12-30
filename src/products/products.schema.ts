import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';
import { Region } from 'src/regions/regions.schema';
import { formatDate } from 'src/services/common.services';
import { Category } from 'src/categories/categories.schema';
import { subcategory } from 'src/subcategories/subcategories.schema';

export type ProductDocument = Product & Document;

interface Attribute {
  attributeName: string;
  value: string;
  unit: any; // Accepts any value
}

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
export class Product {
  @Prop({ index:true })
  productName: string;

  @Prop({})
  description: string;

  @Prop({ type: [{ type: MongooseSchema.Types.ObjectId, ref: 'Region' }],index:true })
  regions: Region[];

  @Prop({ type: [{ type: String }] })
  productImages: string[];

  @Prop({ type: [{ type: String }] })
  productImagesURL: string[];

  @Prop({ type: String, default: null })
  brand: string;

  @Prop({ type: String, default: null })
  model: string;

  @Prop({ type: String, default: null })
  modelNumber: string;

  @Prop({ type: String, default: null })
  sku: string;


  @Prop({ type: String, default: null,index:true })
  icecatReferenceNumber: string;

  @Prop({ type: String, default: null })
  manufacturerPartNumber: string;

  @Prop({ type: String, default: null })
  warranty: string;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'Category',
    required: true,
    index: true
  })
  category: Category;

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'subcategory',
    required: true,
    index: true
  })
  subcategory: subcategory;

  // @Prop([{ attributeName: String, value: String, unit: {} }])
  // attributes: Array<{ attributeName: string; value: string; unit: object }>;

  @Prop([{ attributeName: String, value: String, unit: {} , updateByMasterModel: Boolean}])
  attributes: Attribute[];

  @Prop({ default: 'active',index:true })
  status: string;

  @Prop({ type: Date, default: null,index:true })
  deletedAt: Date;

  @Prop()
  translations: [];

  @Prop({ default: null })
  addProductFrom: string;

  @Prop({})
  displayName: string;

  @Prop( { type: Boolean, default: false })
  isMasterchild: string

  @Prop({ default: null })
  product_family: string;

  @Prop({ default: null })
  product_series: string;

  @Prop({ default: null })
  icecat_product_name: string;

  @Prop({ default: '' })
  familyName: string;
}

export const ProductSchema = SchemaFactory.createForClass(Product);



// Compound index for commonly queried fields (regions, category, subcategory)
ProductSchema.index({ regions: 1, category: 1, subcategory: 1 });

// Compound index for sorting by productName and filtering by status
ProductSchema.index({ productName: 1, status: 1 });

// Partial index on deletedAt for active products (non-deleted)
ProductSchema.index({ deletedAt: 1 }, { partialFilterExpression: { deletedAt: null } });
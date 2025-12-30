import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';
import { Region } from '../regions/regions.schema';
import { formatDate } from '../services/common.services';
import { Category } from '../categories/categories.schema';
import { subcategory } from '../subcategories/subcategories.schema';

export type IcecatDocument = Icecat & Document;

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
export class Icecat {
  @Prop({ 
    // required: true,
    index:true })
  productName: string;

    @Prop({})
  description: string;

  @Prop({ type: [{ type: MongooseSchema.Types.ObjectId, ref: 'Region' }],index:true })
  regions: Region[]

  // @Prop({ type: [{ type: String }] })
  // productImages: string[];

//  @Prop({ type: [{ type: String }] })
//   productImagesURL: string[];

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
  warranty: string; // Just store a flat list of features without group names

 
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

  @Prop([{ attributeName: String, value: String, unit: {} }])
  attributes: Attribute[];

  @Prop({ default: 'pending',index:true })
  status: string;


  @Prop({ type: Date, default: null,index:true })
  deletedAt: Date;

  @Prop()
  translations: [];

   @Prop({ default: null })
  addProductFrom: string;

   @Prop({})
  displayName: string;
}

export const IcecatSchema = SchemaFactory.createForClass(Icecat);



// // Compound index for commonly queried fields (regions, category, subcategory)
// IcecatSchema.index({ regions: 1, category: 1, subcategory: 1 });

// // Compound index for sorting by productName and filtering by status
// IcecatSchema.index({ productName: 1, status: 1 });

// // Partial index on deletedAt for active products (non-deleted)
// IcecatSchema.index({ deletedAt: 1 }, { partialFilterExpression: { deletedAt: null } });
import { Schema, Prop, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as mongooseSchema } from 'mongoose';
import { formatDate } from '../services/common.services';

@Schema()
export class Accessory {
  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'Accessory' })
  accessoryId: mongooseSchema.Types.ObjectId;
}

@Schema({ _id: false })
export class MappedSubcategory {
  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'subcategory' })
  subcategoryId: mongooseSchema.Types.ObjectId;

  @Prop([Accessory])
  mappedAccessories: Accessory[];
}

@Schema({ _id: false })
export class MappedCategory {
  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'Category' })
  categoryId: mongooseSchema.Types.ObjectId;

  @Prop([MappedSubcategory]) // Use the class reference directly
  mappedSubcategories: MappedSubcategory[];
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
export class Mapping {
  @Prop({ type: mongooseSchema.Types.ObjectId, ref: 'Product' })
  productId: mongooseSchema.Types.ObjectId;

  @Prop(MappedCategory) // Use the class reference directly
  mappedCategory: MappedCategory;
}

export type MappingDocument = Mapping & Document;
export const AccessorySchema = SchemaFactory.createForClass(Accessory);
export const MappedSubcategorySchema =
  SchemaFactory.createForClass(MappedSubcategory);
export const MappedCategorySchema =
  SchemaFactory.createForClass(MappedCategory);
export const MappingSchema = SchemaFactory.createForClass(Mapping);

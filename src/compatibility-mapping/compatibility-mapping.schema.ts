// CompatibilityMapping.schema.ts

import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { formatDate } from 'src/services/common.services';

export type CompatibilityMappingDocument = CompatibilityMapping & Document;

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
export class CompatibilityMapping {
  @Prop({ type: Object, required: true })
  productSubcategory: Record<string, any>;

  @Prop({ type: Object, required: true })
  accessorySubcategory: Record<string, any>;

  @Prop({ type: [{ type: Object }] })
  connections: Record<string, any>[];
}

export const CompatibilityMappingSchema =
  SchemaFactory.createForClass(CompatibilityMapping);

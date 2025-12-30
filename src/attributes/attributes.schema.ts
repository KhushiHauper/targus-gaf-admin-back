import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { formatDate } from '../services/common.services';
import { Unit } from 'src/units/units.schema';

export type AttributeDocument = Attribute & Document;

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
export class Attribute {
  @Prop({ required: true, unique: true })
  attributeName: string;

  @Prop()
  icecatName: string;

  @Prop({ type: [{ type: Types.ObjectId, ref: 'Unit' }] })
  supportedUnits: Unit[];

  @Prop({ required: true, default: 'active' })
  status: string;

  @Prop()
  translations: [];
}
export const AttributeSchema = SchemaFactory.createForClass(Attribute);

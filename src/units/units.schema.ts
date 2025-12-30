import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { Document, Model, Mongoose, Types } from 'mongoose';
import { formatDate } from '../services/common.services';
import { HttpException, HttpStatus } from '@nestjs/common';

export type UnitDocument = Unit & Document;

@Schema({
  timestamps: true,
  toJSON: {
    transform: function (_, ret) {
      ret.id = ret._id;
      delete ret._id;
      ret.createdAt = formatDate(ret.createdAt);
      ret.updatedAt = formatDate(ret.updatedAt);

      if (ret.supportedValues && Array.isArray(ret.supportedValues)) {
        ret.supportedValues = ret.supportedValues.map(({ value, id }) => ({
          value,
          id,
        }));
      }
      return ret;
    },
  },
})
export class Unit {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  symbol: string;

  @Prop({ required: true })
  unitType: string;

  @Prop({ type: [{ type: Types.ObjectId, ref: 'Region', default: null }] })
  regions: Types.ObjectId[]; // Array of language IDs unique: true

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  createdBy: Types.ObjectId;

  @Prop({ required: true, default: 'active' })
  status: string;

  @Prop({ type: [{ value: { type: String } }] })
  supportedValues: { value: string }[];

  @Prop({ default: false })
  isSelected: boolean;

  @Prop()
  isCustom: boolean;
}

export const UnitSchema = SchemaFactory.createForClass(Unit);

UnitSchema.pre<UnitDocument>('save', async function (next) {
  if (this.isSelected) {
    try {
      // Check if the current document is being updated
      if (
        this.isModified('name') ||
        this.isModified('unitType') ||
        this.isModified('regions') ||
        this.isModified('status') ||
        this.isModified('supportedValues')
      ) {
        next(); // Skip the duplicate check
      } else {
        const existingUnit = await this.$model('Unit')
          .findOne({
            symbol: this.symbol,
            isSelected: true,
          })
          .exec();

        if (existingUnit) {
          throw new HttpException('Duplicate found', HttpStatus.OK);
        }
        next();
      }
    } catch (err) {
      return next(err);
    }
  } else {
    next();
  }
});

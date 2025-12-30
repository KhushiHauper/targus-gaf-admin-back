import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { formatDate } from '../services/common.services';

export type LanguageDocument = Language & Document;

@Schema({
  timestamps: true,
  toJSON: {
    transform: function (_: any, ret: any) {
      ret.id = ret._id;
      delete ret._id;
      ret.createdAt = formatDate(ret.createdAt);
      ret.updatedAt = formatDate(ret.updatedAt);
      return ret;
    },
  } as any,
})
export class Language {
  @Prop({ required: true })
  languageName: string;

  @Prop({ required: true, unique: true })
  languageCode: string;

  @Prop({ default: '' })
  languageNativeName: string;

  @Prop({ default: false })
  isSelected: boolean;

  @Prop({ required: true, default: 'active' })
  status: string;

  @Prop({ type: Date, default: null })
  deletedAt: Date;
}

export const LanguageSchema = SchemaFactory.createForClass(Language);

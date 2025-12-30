import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { formatDate } from 'src/services/common.services';

export type TranslationDocument = Translation & Document;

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
export class Translation {
  @Prop({ required: true, unique: true })
  labelText: string;

  @Prop()
  description: string;

  @Prop({
    type: [
      {
        languageName: { type: String, default: null },
        languageCode: { type: String, default: null },
        value: { type: String, default: null },
        languageId: { type: Types.ObjectId, ref: 'Language', default: null },
      },
    ],
  })
  translations: {
    languageName: string;
    languageCode: string;
    value: string;
    languageId: Types.ObjectId;
  }[];
}

export const TranslationSchema = SchemaFactory.createForClass(Translation);

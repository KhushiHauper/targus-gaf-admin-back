import { Schema, Prop, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

@Schema()
export class Option {
  @Prop()
  value: string;

  @Prop()
  image: string;

  @Prop()
  translations: []; // Add translations field for options
}

@Schema({ timestamps: true })
export class Quiz {
  @Prop({ type: Object })
  subcategory: Record<string, any>;

  @Prop({
    type: [
      {
        title: String,
        options: [], // Use the Option schema for options
        attributeName: { type: String, default: null },
        translations: [], // Add translations field for questions
      },
    ],
    default: [],
  })
  questions: Array<{
    title: string;
    options: [];
    attributeName: string | null;
    translations: []; // Add translations field for questions
  }>;

  @Prop({ type: Types.ObjectId, ref: 'Region', default: null })
  region: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  createdBy: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  lastmodifiedby: Types.ObjectId;

  @Prop({ type: Date, default: null })
  deletedAt: Date;

  @Prop()
  translations: [];
}

export type QuizDocument = Quiz & Document;
export const QuizSchema = SchemaFactory.createForClass(Quiz);

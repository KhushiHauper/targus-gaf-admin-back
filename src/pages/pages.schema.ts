import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';

export type PagesDocument = Pages & Document;
@Schema({ timestamps: true, versionKey: false })
export class Pages {
  @Prop({
    trim: true,
  })
  id?: string;

  @Prop({
    trim: true,
  })
  handle?: string;

  @Prop()
  body_html?: string;

  @Prop({
    trim: true,
  })
  author?: string;

  @Prop()
  template_suffix?: string;

  @Prop()
  translation?: [];

  @Prop({
    type: MongooseSchema.Types.ObjectId,
    ref: 'Regoin',
  })
  regionId?: string;
}
export const PagesSchema = SchemaFactory.createForClass(Pages);

import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type PermissionRequestDocument = Permission & Document;

export enum Status {
  PENDING = 'pending',
  ACCEPT = 'accepted',
  REJECT = 'rejected',
}

@Schema({ timestamps: true })
export class Permission {
  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  userId: Types.ObjectId;

  @Prop({ required: true })
  moduleName: string;

  @Prop({ required: true })
  url: string;

  @Prop({ default: [] })
  activities: [];

  @Prop({ enum: Object.values(Status), default: Status.PENDING })
  status: string;
}

export const PermissionRequestSchema = SchemaFactory.createForClass(Permission);

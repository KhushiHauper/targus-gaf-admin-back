import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { formatDate } from '../services/common.services';

export type RoleDocument = Role & Document;

@Schema({
  timestamps: true,
  toJSON: {
    transform: function (_, ret) {
      ret.createdAt = formatDate(ret.createdAt);
      ret.updatedAt = formatDate(ret.updatedAt);
      if (ret.permissions) {
        ret.permissions.forEach((permission) => {
          delete permission.createdAt;
          delete permission.updatedAt;

          if (permission.moduleActivities) {
            permission.moduleActivities.forEach((activity) => {
              delete activity.createdAt;
              delete activity.updatedAt;
            });
          }
        });
      }
      return ret;
    },
  },
})
export class Role {
  @Prop({ required: true, unique: true })
  roleName: string;

  @Prop({
    type: [
      {
        moduleName: String,
        moduleUrl: String,
        moduleActivities: [
          {
            activityName: String,
            activityFunction: String,
            isSelected: Boolean,
          },
        ],
      },
    ],
    default: [],
  })
  permissions: {
    moduleName: string;
    moduleUrl: string;
    moduleActivities: {
      activityName: string;
      activityFunction: string;
      isSelected: boolean;
    }[];
  }[];

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  lastmodifiedby: Types.ObjectId;
}

export const RoleSchema = SchemaFactory.createForClass(Role);
RoleSchema.set('timestamps', false);

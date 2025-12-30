import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { formatDate } from '../services/common.services';

export type UserDocument = User & Document;

export enum Status {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

export enum Department {
  GUEST = 'guest',
  MARKETING = 'marketing',
  SALES = 'sales',
  ECOMMERCE = 'e-commerce',
}

@Schema({
  timestamps: true,
  toJSON: {
    transform: function (_: any, ret: any) {
      ret.id = ret._id;
      delete ret._id;
      ret.createdAt = formatDate(ret?.createdAt);
      ret.updatedAt = formatDate(ret?.updatedAt);
      return ret;
    },
  } as any,
})
export class User {
  @Prop({
    type: {
      firstName: { type: String },
      lastName: { type: String },
      email: { type: String, unique: true },
      password: { type: String },
      contact: {
        type: String,
        required:false
      },
      department: {
        type: String,
        default: Department.MARKETING,
      },
      status: {
        type: String,
        default: Status.INACTIVE,
      },
      role: { type: Types.ObjectId, ref: 'Role' },
      // region: { type: Types.ObjectId, ref: 'Region', default: null },
      region: [{ type: Types.ObjectId, ref: 'Region', default: null }],
      isUserForRetailer: { type: Boolean, default: false },
      retailerForThisUser: {
        type: Types.ObjectId,
        ref: 'Retailer',
        default: null,
      },
    },
  })
  overview: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    contact?: string;
    department: Department;
    status: Status;
    role: Types.ObjectId;
    region: Types.ObjectId[];
    retailerForThisUser: Types.ObjectId;
    isUserForRetailer: boolean;
  };

  @Prop({
    // default: [
    //   'users:add',
    //   'users:view',
    //   'users:delete',
    //   'auth:add',
    //   'auth:view',
    //   'auth:delete',
    //   'dashboard:dashboard',
    //   'translations:add',
    //   'translations:view',
    //   'translations:delete',
    //   'languages:add',
    //   'languages:view',
    //   'languages:delete',
    //   'demo:add',
    //   'demo:view',
    //   'demo:delete',
    //   'adduser:add',
    //   'adduser:view',
    //   'adduser:delete',
    //   'edituser:add',
    //   'edituser:view',
    //   'edituser:delete',
    //   'region:add',
    //   'region:edit',
    //   'region:delete',
    //   'unit:add',
    //   'unit:edit',
    //   'unit:delete',
    // ],
  })
  permissions: [];

  @Prop({ default: false })
  isAdmin: boolean;

  @Prop({ type: Types.ObjectId, ref: 'User', default: null })
  createdBy: Types.ObjectId;

  @Prop({ type: Date, default: null })
  joiningDate: Date;

  @Prop({ type: String, default: null })
  lastLoginDate: string;

  @Prop({ type: Date, default: null })
  deletedAt: Date;

  @Prop({ type: String, default: null })
  resetPasswordToken: null;

  @Prop({ type: Date, default: null })
  resetPasswordTokenExpiry: null;

  @Prop({ default: true })
  is2FA: boolean;

  @Prop({ default: null })
  is2FACode: string;
}

export const UserSchema = SchemaFactory.createForClass(User);

// Add _id property to User class or interface
export interface User extends Document {
  _id: string;
  overview: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    contact?: string;
    department: Department;
    status: Status;
    role: Types.ObjectId;
    region: Types.ObjectId[];
    retailerForThisUser: Types.ObjectId;
    isUserForRetailer: boolean;
  };
  token: string;
  permissions: [];
  resetPasswordToken: null;
  resetPasswordTokenExpiry: null;
}

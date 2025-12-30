import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { formatDate } from '../services/common.services';

export type productCronJobDocument = ProductCronJob & Document;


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
  export class ProductCronJob {
    @Prop({ required: true, unique: true })
    cronJobName: string;
  
    @Prop({required:true})
    cronJobPurpose: string;
  
    @Prop({ required: true, default: 'active' })
    status: boolean;
  
    @Prop({required:true,default:'false'})
    isRunning:boolean

    @Prop({required:true})
    count: string;

    @Prop({required:true})
    searchString: string;

    @Prop({required:false})
    brand: string;

    @Prop({required:true})
    sortMethod: string;
    
  }
  export const ProductCronJobSchema = SchemaFactory.createForClass(ProductCronJob);
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { formatDate } from 'src/services/common.services';

export type MasterDocument = Master & Document;

@Schema({
  timestamps: true,

})
export class Master {


  @Prop({})
  keyword: string;

  // @Prop({ required: true })
  // isMaster: boolean;

  // @Prop({  })
  // modelNumbers: string[];

  @Prop({ type: Object  , syncAttributeselected: [{ type: String }]})
  masterModel:object;

  @Prop({})
  adminID: string;


  @Prop({})
  selecteAttributes: string[];

  @Prop({})
  ProductInfo: string[];


  @Prop({})
  brandName: string;

  @Prop({})
  productFamily: string;


  @Prop({ type: Object })
selectedProductGroup: object;

@Prop({})
removedproduct: string[]


@Prop({})
deletedChildModel: string[]
@Prop()
MasterDeleted: boolean;


@Prop({})
powerGroups: string[]

}

export const MasterSchema = SchemaFactory.createForClass(Master);

import { IsArray, IsNotEmpty, ValidateNested, IsObject, IsString } from 'class-validator';
import { Type } from 'class-transformer';


export class CreateMasterDto {
  // @IsNotEmpty({ message: 'Name is required' })
  // productName: string;



  // @IsNotEmpty( { message: 'ID is required' })
  masterModel: {id: string, displayName: string, _id: string};

  // modelNumbers: string[]; 

  keyword: string;

  selecteAttributes: string[];

  ProductInfo: string[];

  brandName: string;

  productFamily: string;

  selectedProductGroup: object;

  powerGroups: string[];

  // @IsNotEmpty( { message: 'Admin ID is required' })
  adminID: string;


  // @IsNotEmpty( { message: 'Model Number is required' })
  // modelNumber: string;




}

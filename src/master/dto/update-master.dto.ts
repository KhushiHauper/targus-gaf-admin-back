import { Optional } from '@nestjs/common';
import {
  IsArray,
  IsNotEmpty,
  IsOptional,
  ValidateNested,
  IsObject,
  IsString,

} from 'class-validator';
import { Type } from 'class-transformer';




export class UpdateMasterDto {




  // @IsOptional()
  // @IsNotEmpty({ message: 'ID is required' })
  // @IsString({ message: 'Master Model must be a string' })
  // masterModel?: string;

  // @IsOptional()
  // @IsArray({ message: 'Model Numbers must be a array' })
  // modelNumbers: [];

  @IsOptional()
  @IsNotEmpty({ message: 'keyword is required' })
  @IsString({ message: 'keyword must be a string' })
  keyword?: string;



  @IsOptional()
  @IsArray({ message: 'ProductInfo must be a array' })
  ProductInfo: [];


  @IsOptional()
  @IsObject({ message: 'MasterModel must be a object' })
  masterModel: {}

  @IsOptional()
  @IsObject({ message: 'selectedProductGroup must be a object' })
  selectedProductGroup: {}


  @IsOptional()
  @IsArray({ message: 'selecteAttributes must be a array' })
  selecteAttributes: [];

 @IsOptional()
  @IsArray({ message: 'selecteAttributes must be a array' })
  powerGroups: [];


}


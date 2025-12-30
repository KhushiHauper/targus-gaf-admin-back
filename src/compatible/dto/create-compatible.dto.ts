import { IsArray, IsNotEmpty, ValidateNested, IsObject } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateCompatibleDto {
  @IsNotEmpty({ message: 'Region Id is required' })
  regionId: string;

  @IsNotEmpty({ message: 'Product Id is required' })
  productId: string;

  @IsNotEmpty({ message: 'Accessory Model Mumber is required' })
  modelNumber: string;
}

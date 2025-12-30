import { Optional } from '@nestjs/common';
import {
  IsArray,
  IsNotEmpty,
  IsOptional,
  ValidateNested,
  IsObject
} from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateAccessoryDto {
  @IsOptional()
  @IsNotEmpty({ message: 'Accessory name is required' })
  accessoryName: string;

  @IsOptional()
  @IsArray({ message: 'Regions are must be in array' })
  @IsNotEmpty({ message: 'Regions is required' })
  regions: [];

  @IsOptional()
  @IsNotEmpty({ message: 'Description is required' })
  description: string;

  @IsOptional()
  @IsNotEmpty({ message: 'subcategory is required' })
  subcategory: string;

  @IsOptional()
  @IsArray({ message: 'Subsubcategory are must be in array' })
  subsubcategory: [];

  @IsOptional()
  @IsNotEmpty({ message: 'Attributes is required' })
  attributes: string;

  @IsOptional()
  @IsArray({ message: 'StoreMappedProduct must be an array' })
  @ValidateNested({ each: true })
  @Type(() => Object)
  @IsObject({ each: true })
  storeMappedProduct: Record<string, any>[];
}

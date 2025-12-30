import { IsArray, IsNotEmpty, ValidateNested, IsObject } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateAccessoryDto {
  @IsNotEmpty({ message: 'Accessory name is required' })
  accessoryName: string;

  @IsArray({ message: 'Regions are must be in array' })
  @IsNotEmpty({ message: 'Regions is required' })
  regions: [];

  @IsNotEmpty({ message: 'Description is required' })
  description: string;

  @IsNotEmpty({ message: 'category is required' })
  category: string;

  @IsNotEmpty({ message: 'Attributes is required' })
  attributes: string;

  @IsArray({ message: 'StoreMappedProduct must be an array' })
  @ValidateNested({ each: true })
  @Type(() => Object)
  @IsObject({ each: true })
  storeMappedProduct: Record<string, any>[];
}

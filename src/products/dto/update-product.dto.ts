import { IsArray, IsNotEmpty, IsOptional } from 'class-validator';

export class UpdateProductDto {
  @IsOptional()
  @IsNotEmpty({ message: 'Product name is required' })
  displayName: string;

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
  @IsNotEmpty({ message: 'category is required' })
  category: string;

  @IsOptional()
  @IsNotEmpty({ message: 'Attributes is required' })
  attributes: [];
}

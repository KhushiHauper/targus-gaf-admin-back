import { IsArray, IsNotEmpty } from 'class-validator';

export class CreateProductDto {
  @IsNotEmpty({ message: 'Product name is required' })
  displayName: string;

  @IsArray({ message: 'Regions are must be in array' })
  @IsNotEmpty({ message: 'Regions is required' })
  regions: [];

  @IsNotEmpty({ message: 'Description is required' })
  description: string;

  @IsNotEmpty({ message: 'category is required' })
  category: string;

  @IsNotEmpty({ message: 'subcategory is required' })
  subcategory: string;

  @IsNotEmpty({ message: 'Attributes is required' })
  attributes: [];
}

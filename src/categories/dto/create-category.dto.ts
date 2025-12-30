import { IsArray, IsNotEmpty } from 'class-validator';

export class CreateCategoryDto {
  @IsNotEmpty({ message: 'Category name is required' })
  categoryName: string;

  @IsArray({ message: 'Subcategory are must be in array' })
  @IsNotEmpty({ message: 'Subcategory is required' })
  subcategory: string[];

  @IsArray({ message: 'Notes are must be in array' })
  notes: string[];
}

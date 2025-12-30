import { IsArray, IsNotEmpty, IsOptional } from 'class-validator';

export class UpdateCategoryDto {
  @IsOptional()
  @IsNotEmpty({ message: 'Category name is required' })
  categoryName: string;

  @IsOptional()
  @IsNotEmpty({ message: 'Subcategory is required' })
  subcategory: string;

  @IsOptional()
  @IsArray({ message: 'Notes are must be in array' })
  notes: string[];
}

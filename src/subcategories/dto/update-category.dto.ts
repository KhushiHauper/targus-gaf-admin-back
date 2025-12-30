import { IsArray, IsBoolean, IsNotEmpty, IsOptional } from 'class-validator';

export class UpdatesubcategoryDto {
  @IsOptional()
  @IsNotEmpty({ message: 'subcategory name is required' })
  subcategoryName: string;

  @IsOptional()
  @IsArray({ message: 'SupportedAttributes are must be in array' })
  @IsNotEmpty({ message: 'SupportedAttributes is required' })
  supportedAttributes: [];

  @IsOptional()
  @IsNotEmpty({ message: 'Description is required' })
  description: string;

  @IsOptional()
  @IsArray({ message: 'Notes are must be in array' })
  notes: [];

  @IsOptional()
  @IsArray({ message: 'Compatibility are must be in array' })
  compatibility: string[];

  @IsOptional()
  @IsBoolean({ message: 'isShowFit must be in boolean' })
  isShowFit: boolean;
}

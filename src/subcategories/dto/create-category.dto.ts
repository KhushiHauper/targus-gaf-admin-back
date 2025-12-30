import { IsArray, IsBoolean, IsNotEmpty } from 'class-validator';

export class FilteredAttributeItem {
  attributeName: string;
  value: any[]; // Adjust the data type based on the actual content of the 'value' array
}

export class CreatesubcategoryDto {
  @IsNotEmpty({ message: 'subcategory name is required' })
  subcategoryName: string;

  @IsArray({ message: 'SupportedAttributes are must be in array' })
  @IsNotEmpty({ message: 'SupportedAttributes is required' })
  supportedAttributes: string[];

  @IsNotEmpty({ message: 'Description is required' })
  description: string;

  @IsArray({ message: 'Notes are must be in array' })
  notes: string[];

  @IsArray({ message: 'Compatibility are must be in array' })
  compatibility: string[];

  @IsArray({ message: 'Filtered Attribute are must be in array' })
  filteredAttribute: FilteredAttributeItem[];

  @IsBoolean({ message: 'isShowFit must be in boolean' })
  isShowFit: boolean;
}

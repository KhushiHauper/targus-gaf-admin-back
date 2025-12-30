import { IsArray, IsNotEmpty, IsOptional } from 'class-validator';

export class UpdateAttributeDto {
  @IsOptional()
  @IsNotEmpty({ message: 'Attribute name is required' })
  attributeName: string;

  @IsOptional()
  @IsArray({ message: 'SupportedUnits are must be in array' })
  @IsNotEmpty({ message: 'SupportedUnits is required' })
  supportedUnits: [];
}

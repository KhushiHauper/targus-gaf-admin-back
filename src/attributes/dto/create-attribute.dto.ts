import { IsArray, IsNotEmpty, IsString } from 'class-validator';

export class CreateAttributeDto {
  @IsNotEmpty({ message: 'Attribute name is required' })
  attributeName: string;

  @IsString()
  icecatName: string;

  @IsArray({ message: 'SupportedUnits are must be in array' })
  @IsNotEmpty({ message: 'SupportedUnits is required' })
  supportedUnits: [];
}

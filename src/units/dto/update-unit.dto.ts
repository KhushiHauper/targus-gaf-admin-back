import { IsArray, IsNotEmpty, IsOptional } from 'class-validator';

export class UpdateUnitDto {
  @IsOptional()
  @IsNotEmpty({ message: 'Name is required' })
  name: string;

  @IsOptional()
  @IsArray({ message: 'Regions are must be in array' })
  @IsNotEmpty({ message: 'Regions is required' })
  regions: [];

  @IsOptional()
  @IsArray({ message: 'SupportedValues are must be in array' })
  @IsNotEmpty({ message: 'SupportedValues are required' })
  supportedValues: [];

  @IsOptional()
  status?: string;
}

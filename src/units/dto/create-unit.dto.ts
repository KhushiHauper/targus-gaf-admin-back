  import { IsArray, IsNotEmpty } from 'class-validator';

  export class CreateUnitDto {
    @IsNotEmpty({ message: 'Name is required' })
    name: string;

    @IsArray({ message: 'Regions are must be in array' })
    @IsNotEmpty({ message: 'Regions is required' })
    regions: [];

    @IsArray({ message: 'SupportedValues are must be in array' })
    @IsNotEmpty({ message: 'SupportedValues are required' })
    supportedValues: [];
  }

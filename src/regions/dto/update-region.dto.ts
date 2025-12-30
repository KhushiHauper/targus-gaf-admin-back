import { IsArray, IsNotEmpty, IsOptional, IsUrl } from 'class-validator';
import { Typecoordinates } from '../regions.schema';

export class UpdateRegionDto {
  @IsOptional()
  @IsNotEmpty({ message: 'Name is required' })
  regionName?: string;

  @IsOptional()
  @IsNotEmpty({ message: 'Url is required' })
  @IsUrl()
  regionUrl?: string;

  @IsOptional()
  @IsArray({ message: 'Languages are must be in array' })
  @IsNotEmpty({ message: 'Languages are required' })
  language?: [];

  @IsOptional()
  @IsArray()
  notes?: [];

  @IsOptional()
  @IsArray()
  regionalContacts?: [];

  @IsOptional()
  status?: string;

  @IsOptional()
  latitude: string;

  @IsOptional()
  longitude: string;

  @IsOptional()
  coordinates: Typecoordinates[];

  @IsOptional()
  contactUsNumber: string;

   @IsOptional()
  contactUsNumberNZ: string;
}

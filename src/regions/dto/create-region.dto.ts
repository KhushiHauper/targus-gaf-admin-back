import { IsArray, IsNotEmpty, IsUrl, IsOptional } from 'class-validator';
import { Typecoordinates} from '../regions.schema';

export class CreateRegionDto {
  @IsNotEmpty({ message: 'Name is required' })
  regionName: string;

  @IsNotEmpty({ message: 'Url is required' })
  @IsUrl()
  regionUrl: string;

  @IsArray({ message: 'Languages are must be in array' })
  @IsNotEmpty({ message: 'Languages are required' })
  language: [];

  @IsArray()
  notes: [];

  @IsArray()
  regionalContacts: [];

  @IsOptional()
  shopify_shop: string;

  @IsOptional()
  shopify_api_access_token: string;

  @IsOptional()
  latitude: string;

  @IsOptional()
  longitude: string;


  @IsOptional ()
  coordinates:Typecoordinates[]

  @IsOptional()
  contactUsNumber: string;

   @IsOptional()
  contactUsNumberNZ: string;
}

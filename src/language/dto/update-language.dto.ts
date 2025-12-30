import { IsNotEmpty, IsString, IsOptional } from 'class-validator';

export class UpdateLanguageDto {
  @IsOptional()
  @IsNotEmpty()
  @IsString()
  languageName?: string;

  @IsOptional()
  @IsNotEmpty()
  @IsString()
  languageCode?: string;

  @IsOptional()
  @IsNotEmpty()
  @IsString()
  languageNativeName?: string;

  @IsOptional()
  status?: string;
}

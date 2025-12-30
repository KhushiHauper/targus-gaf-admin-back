import { IsNotEmpty, IsString, IsOptional } from 'class-validator';

export class UpdateTranslationDto {
    @IsOptional()
    labelText?: string;

    @IsOptional()
    description?: string;

    @IsOptional()
    translations?: [];
}

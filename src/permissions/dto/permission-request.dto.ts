import { IsNotEmpty, IsString } from 'class-validator';

export class PermissionRequestDto {
  @IsNotEmpty()
  @IsString()
  moduleName: string;

  @IsNotEmpty()
  @IsString()
  url: string;
}

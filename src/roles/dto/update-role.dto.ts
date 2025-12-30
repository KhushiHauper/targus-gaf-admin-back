import {
  IsString,
  IsBoolean,
  IsArray,
  ValidateNested,
  ArrayNotEmpty,
  ArrayMinSize,
  IsOptional,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ActivityDto {
  @IsString()
  activityName: string;

  @IsString()
  activityFunction: string;

  @IsBoolean()
  isSelected: boolean;
}

export class PermissionDto {
  @IsString()
  moduleName: string;

  @IsString()
  moduleUrl: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ActivityDto)
  moduleActivities: ActivityDto[];
}

export class UpdateRoleDto {
  @IsOptional()
  @IsString()
  roleName: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PermissionDto)
  permissions: PermissionDto[];
}

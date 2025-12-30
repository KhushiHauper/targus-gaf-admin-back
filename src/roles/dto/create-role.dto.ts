import {
  IsString,
  IsBoolean,
  IsArray,
  ValidateNested,
  ArrayNotEmpty,
  ArrayMinSize,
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

export class CreateRoleDto {
  @IsString()
  roleName: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PermissionDto)
  permissions: PermissionDto[];
}

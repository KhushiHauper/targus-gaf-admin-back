import {
  IsString,
  IsEmail,
  IsOptional,
  IsEnum,
  IsPhoneNumber,
  IsNotEmpty,
} from 'class-validator';

export class OverviewDto {
  @IsOptional()
  @IsString()
  firstName: string;

  @IsOptional()
  @IsString()
  lastName: string;

  @IsOptional()
  @IsEmail()
  email: string;

  @IsOptional()
  @IsEnum(['active', 'inactive'])
  status: string;

  @IsOptional()
  @IsPhoneNumber('IN')
  contact: string;

  @IsOptional()
  @IsEnum(['guest', 'marketing', 'sales', 'e-commerce'])
  department: string;

  @IsOptional()
  @IsNotEmpty({ message: 'Role is required' })
  role: string;
}

export class UpdateUserDto {
  @IsOptional()
  overview: OverviewDto;
  permissions: string[];
}

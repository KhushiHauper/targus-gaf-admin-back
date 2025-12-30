import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsPhoneNumber,
  ValidateNested,
} from 'class-validator';
import { Department, Status } from '../user.schema';
import { Type } from 'class-transformer';

export class ForgotPasswordDto {
  @IsNotEmpty({ message: 'Email is required' })
  @IsEmail({}, { message: 'Email is not valid ' })
  email: string;
}

export class ResetPasswordDto {
  @IsNotEmpty({ message: 'Password is required' })
  password: string;

  @IsNotEmpty({ message: 'ConfirmPassword is required' })
  confirmpassword: string;
}

export class OverviewDto {
  @IsNotEmpty({ message: 'FirstName is required' })
  firstName: string;

  @IsNotEmpty({ message: 'LastName is required' })
  lastName: string;

  @IsNotEmpty({ message: 'Email is required' })
  @IsEmail()
  email: string;

  @IsOptional()
  contact: string;

  @IsNotEmpty({ message: 'Department is required' })
  @IsEnum(Department)
  department: string;

  @IsOptional()
  @IsNotEmpty({ message: 'Status is required' })
  @IsEnum(Status)
  status: string;

  @IsOptional()
  @IsNotEmpty({ message: 'Role is required' })
  role: string;

  permissions: [];
}

export class CreateUserDto {
  @ValidateNested()
  @Type(() => OverviewDto)
  overview: OverviewDto;

  @IsOptional()
  permissions: [];
}

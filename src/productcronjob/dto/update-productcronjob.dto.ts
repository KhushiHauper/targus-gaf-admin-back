import { IsArray, IsNotEmpty, IsOptional } from 'class-validator';

export class UpdateProductcronjobDto {
  @IsOptional()
  @IsNotEmpty({ message: 'Cronjob name is required' })
  cronJobName: string;

  @IsOptional()
  @IsNotEmpty({ message: 'Cronjob purpose is required' })
  cronJobPurpose: string;

  @IsOptional()
  @IsNotEmpty({ message: 'Status is required' })
  status: boolean;

  @IsOptional()
  @IsNotEmpty({ message: 'Is Running is required' })
  isRunning: boolean;

  @IsOptional()
  @IsNotEmpty({ message: 'Count is required' })
  count: string;

  @IsOptional()
  @IsNotEmpty({ message: 'Search term for cron job is required' })
  searchString: string;

  @IsOptional()
  @IsNotEmpty({ message: 'sorting technique is required' })
  sortMethod: string;
}

import { IsArray, IsNotEmpty } from 'class-validator';

export class CreateProductcronjobDto {
  @IsNotEmpty({ message: 'Cronjob name is required' })
  cronJobName: string;

  @IsNotEmpty({ message: 'Cronjob purpose is required' })
  cronJobPurpose: string;

  @IsNotEmpty({ message: 'Status is required' })
  status: boolean;

  @IsNotEmpty({ message: 'isRunning is required' })
  isRunning: boolean;

  @IsNotEmpty({ message: 'Count is required' })
  count: string;

  @IsNotEmpty({ message: 'Search term for cron job is required' })
  searchString: string;

  @IsNotEmpty({ message: 'sorting technique is required' })
  sortMethod: string;
}

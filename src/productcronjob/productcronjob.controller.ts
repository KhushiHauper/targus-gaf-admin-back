import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Res,
  Query,
} from '@nestjs/common';
import { ProductcronjobService } from './productcronjob.service';
import { CreateProductcronjobDto } from './dto/create-productcronjob.dto';
import { UpdateProductcronjobDto } from './dto/update-productcronjob.dto';
import { AuthGuard } from '@nestjs/passport';
import { PRODUCTCRONJOB, constants } from 'src/config/constant';
import { sendResponse } from 'src/services/common.services';

@Controller('/api/v1/productcronjob')
export class ProductcronjobController {
  constructor(private readonly productcronjobService: ProductcronjobService) {}

  @UseGuards(AuthGuard('jwt'))
  @Post()
  async create(
    @Body() createProductcronjobDto: CreateProductcronjobDto,
    @Res() res: Response,
  ): Promise<any> {
    const result = this.productcronjobService.create(createProductcronjobDto);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCTCRONJOB.CREATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  async getProdutCronJobs(
    @Query('page') page = 1,
    @Query('limit') limit,
    @Query('sort') sort = 'cronJobName',
    @Query('search') search = '',
    @Query('sortBy') sortBy = '',
    @Query('status') status = '',
    @Res() res: Response,
  ): Promise<any> {
    const result = await this.productcronjobService.getProductCronJobs(
      page,
      limit,
      sort,
      search,
      sortBy,
      status,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCTCRONJOB.GET,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':id')
  async getProductCronJobById(@Res() res: Response, @Param('id') id: string) {
    const result = await this.productcronjobService.getProductCronJobById(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCTCRONJOB.GET_SINGLE,
      result,
      null,
    );
  }
  @UseGuards(AuthGuard('jwt'))
  @Patch(':id')
  async updateProductCronJobById(
    @Res() res: Response,
    @Param('id') id: string,
    @Body() UpdateProductcronjobDto: UpdateProductcronjobDto,
  ) {
    const result = await this.productcronjobService.updateProductCronJobById(
      id,
      UpdateProductcronjobDto,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCTCRONJOB.UPDATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete(':id')
  async deleteProductCronJob(
    @Res() res: Response,
    @Param('id') id: string,
  ): Promise<void> {
    await this.productcronjobService.deleteProductCronJob(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCTCRONJOB.DELETE,
      '',
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('/trigger-cron-laptop')
  async triggerCronJob(@Res() res: Response): Promise<any> {
    try {
    
      const isDisabled =
      await this.productcronjobService.isLaptopCronJobDisabled();
    
      if (isDisabled) {
        return sendResponse(
          res,
          constants.WEB_STATUS_CODE.OK, // 409 Conflict status code
          false,
          'The cron job is disabed.Please activate to use it',
          null,
          null,
        );
      }
    
      // Check if the Laptop cron job is running
      const isRunning =
        await this.productcronjobService.isLaptopCronJobRunning();

    
      
      if (isRunning) {
        return sendResponse(
          res,
          constants.WEB_STATUS_CODE.OK, // 409 Conflict status code
          false,
          'A cron job is already running. Please wait until it finishes.',
          null,
          null,
        );
      }

      // Trigger the cron job asynchronously
      setTimeout(() => {
        this.productcronjobService.handleCron(res);
      }, 0);

      return sendResponse(
        res,
        constants.WEB_STATUS_CODE.OK,
        true,
        PRODUCTCRONJOB.EXECUTE,
        null,
        null,
      );
    } catch (error) {
      console.error('Error triggering cron job:', error);
      return sendResponse(
        res,
        constants.WEB_STATUS_CODE.SERVER_ERROR,
        false,
        'Failed to trigger cron job.',
        null,
        error,
      );
    }
  }


  @UseGuards(AuthGuard('jwt'))
  @Post('/trigger-cron-monitor')
  async triggerMonitorCronJob(@Res() res: Response): Promise<any> {
    try {
    
      const isDisabled =
      await this.productcronjobService.isMonitorCronJobDisabled();
    
      if (isDisabled) {
        return sendResponse(
          res,
          constants.WEB_STATUS_CODE.OK, // 409 Conflict status code
          false,
          'The cron job is disabed.Please activate to use it',
          null,
          null,
        );
      }
    
      // Check if the Laptop cron job is running
      const isRunning =
        await this.productcronjobService.isMonitorCronJobRunning();

    
      
      if (isRunning) {
        return sendResponse(
          res,
          constants.WEB_STATUS_CODE.OK, // 409 Conflict status code
          false,
          'A cron job is already running. Please wait until it finishes.',
          null,
          null,
        );
      }

      // Trigger the cron job asynchronously
      setTimeout(() => {
        this.productcronjobService.handleMonitorCron(res);
      }, 0);

      return sendResponse(
        res,
        constants.WEB_STATUS_CODE.OK,
        true,
        PRODUCTCRONJOB.EXECUTE,
        null,
        null,
      );
    } catch (error) {
      console.error('Error triggering cron job:', error);
      return sendResponse(
        res,
        constants.WEB_STATUS_CODE.SERVER_ERROR,
        false,
        'Failed to trigger cron job.',
        null,
        error,
      );
    }
  }



  @UseGuards(AuthGuard('jwt'))
  @Post('/trigger-cron-tablet')
  async triggerTabletCronJob(@Res() res: Response): Promise<any> {
    try {
    
      const isDisabled =
      await this.productcronjobService.isTabletCronJobDisabled();
    
      if (isDisabled) {
        return sendResponse(
          res,
          constants.WEB_STATUS_CODE.OK, // 409 Conflict status code
          false,
          'The cron job is disabed.Please activate to use it',
          null,
          null,
        );
      }
    
      // Check if the tablet cron job is running
      const isRunning =
        await this.productcronjobService.isTabletCronJobRunning();

    
      
      if (isRunning) {
        return sendResponse(
          res,
          constants.WEB_STATUS_CODE.OK, // 409 Conflict status code
          false,
          'A cron job is already running. Please wait until it finishes.',
          null,
          null,
        );
      }

      // Trigger the cron job asynchronously
      setTimeout(() => {
        this.productcronjobService.handleTabletCron(res);
      }, 0);

      return sendResponse(
        res,
        constants.WEB_STATUS_CODE.OK,
        true,
        PRODUCTCRONJOB.EXECUTE,
        null,
        null,
      );
    } catch (error) {
      console.error('Error triggering cron job:', error);
      return sendResponse(
        res,
        constants.WEB_STATUS_CODE.SERVER_ERROR,
        false,
        'Failed to trigger cron job.',
        null,
        error,
      );
    }
  }
}

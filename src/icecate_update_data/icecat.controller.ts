import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
// import { ProductsService } from 'src/products/products.service';
import { IcecatService } from './icecat.service';

import { AuthGuard } from '@nestjs/passport';
import { FilesInterceptor } from '@nestjs/platform-express';
import { sendResponse } from 'src/services/common.services';
import { PRODUCT, MAPPING, constants, ICECAT } from 'src/config/constant';
import { CreateIcecatDto } from './dto/create-icecat.dto';
import { UpdateIcecatDto } from './dto/update-icecat.dto';


import { diskStorage } from 'multer';
// import path, { extname } from 'path';
import * as path from 'path';
import { extname } from 'path';
import { AccessoryService } from 'src/accessory/accessory.service';
import { FileInterceptor } from '@nestjs/platform-express';
import { RegionGuard } from 'src/authentication/guards/region.guard';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ProductsService } from 'src/products/products.service';

const XLSX = require('xlsx');

@Controller('/api/v1/icecat_product')
export class IcecatController {
  constructor(
    // private readonly productsService: ProductsService,
    private readonly icecatService: IcecatService,
    // private readonly accessoryService: AccessoryService,
    // private readonly productService: ProductsService
  ) { }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  async getIcecatProducts(
    @Query('page') page = 1,
    @Query('limit') limit = 10,
    @Query('date') date = '',
    @Query('search') search = '',
    @Query('sort') sort = '',
    @Query('brand') brand = '',
    @Res() res: Response,
    @Req() req: any,
  ): Promise<any> {
    // if (!region) {
    //   region = await this.accessoryService.getDefaultRegionId();
    // }


    const result = await this.icecatService.getIcecatProducts(
      page,
      limit,
      date,
      search,
      sort,
      brand ? brand.split(',') : [],

    );
    // console.log(result, "result")
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ICECAT.GET,
      result,
      null,
    );
  }



  @UseGuards(AuthGuard('jwt'))
  @Get(':id')
  async getProductById(@Res() res: Response, @Param('id') id: string) {
    const result = await this.icecatService.getProductById(id);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ICECAT.GET_SINGLE,
      result,
      null,
    );
  }



  @UseGuards(AuthGuard('jwt'))
  @Get('/refrenceId/:icecatReferenceNumber')
  async getProductByRefrenceNumber(@Res() res: Response, @Param('icecatReferenceNumber') icecatReferenceNumber: string) {
    const result = await this.icecatService.getProductByRefrenceNumber(icecatReferenceNumber);

    return sendResponse(
    res,
    constants.WEB_STATUS_CODE.OK,
    true,
    ICECAT.GET_SINGLE,
    result,
    null,
  );
  }



 @UseGuards(AuthGuard('jwt'))
  @Get('/approvedId/:id')
  async approvedProductById(@Res() res: Response, @Param('id') icecatReferenceNumber: string) {
    const result = await this.icecatService.updateProductFromIcecat(icecatReferenceNumber);

    return sendResponse(
    res,
    constants.WEB_STATUS_CODE.OK,
    true,
    ICECAT.GET_SINGLE,
    result,
    null,
  );
  }


  @UseGuards(AuthGuard('jwt'))
  @Delete(':id')
  async deleteIcecatData(
    @Res() res: Response,
    @Param('id') id: string,
  ): Promise<void> {
    await this.icecatService.deleteIcecatData(id);
    console.log(res, "res")
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ICECAT.DELETE,
      '',
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('/refuseAll')
  async refuseAll(
    @Res() res: Response,
    @Body() body: any,
  ): Promise<void> {
    console.log(body, "body")
    const ids = body || []
    await this.icecatService.refuseAll(ids);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ICECAT.DELETE,
      '',
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('/approveAll')
  async approveAll(
    @Res() res: Response,
    @Body() body: any,
  ): Promise<void> {
    console.log(body, "body")
    const ids = body || []
    await this.icecatService.approveAll(ids);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ICECAT.DELETE,
      '',
      null,
    );
  }
}

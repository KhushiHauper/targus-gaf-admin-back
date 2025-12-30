import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Put,
  Post,
  Query,
  Res,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';


import { AuthGuard } from '@nestjs/passport';
import { MasterService } from './master.service';
import { FilesInterceptor } from '@nestjs/platform-express';
import { sendResponse } from 'src/services/common.services';
import { MASTER, constants } from 'src/config/constant';
import { CreateMasterDto } from './dto/create-master.dto';
import { UpdateMasterDto } from './dto/update-master.dto';
import { Response } from 'express';

export interface RequestWithUser extends Request {
  user: {
    id: string;
    email?: string;

  };
}

@Controller('/api/v1/master')
export class MasterController {
  constructor(private readonly masterService: MasterService) { }

  @UseGuards(AuthGuard('jwt'))
  @Post()
  async create(
    @Body() createMasterDto: CreateMasterDto,
    @Res() res: Response,
    @Req() req: RequestWithUser,
  ): Promise<any> {

    const result = await this.masterService.create(createMasterDto, req);
    // console.log(result, 'result');

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      MASTER.CREATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  async getMasters(
    @Query('page') page = 1,
    @Query('limit') limit = 10,
    @Query('sort') sort = 'name',
    @Query('search') search = '',
    @Query('status') status = '',
    @Query('brand') brand = '',

    @Query('sortBy') sortBy = '',

    @Res() res: Response,
  ): Promise<any> {
    const result = await this.masterService.getMasters(
      page,
      limit,
      sort,
      search,
      status,

      sortBy,
      brand,

    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      MASTER.GET,
      result,
      null,
    );
  }


  @UseGuards(AuthGuard('jwt'))
  @Get('fetch-group-product')
  async fetchProductByProductGroup(
    @Res() res: Response,
    @Query('brand') brand: string,
    @Query('product_group') product_group: string,
    @Query('offset') offset: number,
    @Query('limit') limit: number,
  ) {
    const result = await this.masterService.fetchProductByProductGroup(brand, product_group, offset, limit);

    // console.log(result, "result")
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      MASTER.GET,
      result,
      null,
    );
  }

  @Get('fetch-power-group')
async fetchProductByPowerGroupRating(
  @Res() res: Response,
  @Query('brand') brand: string,
  @Query('product_group') product_group: string,
  @Query('offset') offset: number,
  @Query('limit') limit: number,
) {
  // console.log("Controller received:", { brand, product_group, offset, limit });
  
  let productGroupArray: string[] = [];
  if (product_group) {
    try {
      productGroupArray = JSON.parse(product_group);
    } catch (error) {
      console.error("Failed to parse product_group JSON:", error);
      productGroupArray = [product_group];
    }
  }
  
  // Make sure this method name matches your service
  const result = await this.masterService.fetchProductByPowerGroupRating(
    brand, 
    productGroupArray, 
    offset, 
    limit
  );

  return sendResponse(res, constants.WEB_STATUS_CODE.OK, true, MASTER.GET, result, null);
}


  @UseGuards(AuthGuard('jwt'))
  @Delete(':id')
  async deleteMaster(
    @Res() res: Response,
    @Param('id') id: string,
  ): Promise<void> {
    await this.masterService.deleteMaster(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      MASTER.DELETE,
      '',
      null,
    );
  }


  @UseGuards(AuthGuard('jwt'))
  @Patch('restore/:id')
  async restoreById(
    @Res() res: Response,
    @Body() body: { id: string, selectedProduct: string[] },
    @Req() req: any,
  ) {

    try {
      const result = await this.masterService.restoreById(

        body.id,
        body.selectedProduct
      );

      return sendResponse(
        res,
        constants.WEB_STATUS_CODE.OK,
        true,
        MASTER.UPDATE,
        result,
        null,
      );
    } catch (error) {

      console.error('Controller Error:', error);
      return sendResponse(
        res,
        constants.WEB_STATUS_CODE.INTERNAL_SERVER_ERROR,
        false,
        'Failed to restore products',
        null,
        error.message,
      );
    }
  }




  @UseGuards(AuthGuard('jwt'))
  @Patch('remove-products')
  async removeproductfromMaster(
    @Res() res: Response,
    @Body() body: { masterId: string, ids: string[] },
  ): Promise<void> {
    await this.masterService.productRemoved(body.masterId, body.ids);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      MASTER.UPDATE,
      '',
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':id')
  async getMasterById(@Res() res: Response,
    @Param('id') id: string) {
    const result = await this.masterService.getMasterById(id);

    // console.log(result, "result")
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      MASTER.GET_SINGLE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('fetch-group/:brand')
  async fetchProductGroupByBrand(
    @Res() res: Response,
    @Param('brand') brand: string,
    @Query('search') search: string
  ) {
    const result = await this.masterService.fetchProductGroupByBrand(brand, search);

    // console.log(result, "result")
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      MASTER.GET_SINGLE,
      result,
      null,
    );
  }


  @UseGuards(AuthGuard('jwt'))
  @Patch(':id')
  async updateMasterById(
    @Res() res: Response,
    @Param('id') id: string,
    @Body() updateMasterDto: UpdateMasterDto,
    @Req() req: any,
  ) {
    const result = await this.masterService.updateMasterById(
      id,
      updateMasterDto,
      req,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      MASTER.UPDATE,
      result,
      null,
    );
  }

@UseGuards(AuthGuard('jwt'))
@Post('syncAttribute/:id') 
async syncAttribute(
  @Res() res: Response,
  @Body() updateMasterDto: UpdateMasterDto,
  @Param('id') id: string, 
  @Req() req: any,
) {
  
  
  const result = await this.masterService.syncAttribute(
    id, 
    updateMasterDto,
    req,
  );
  
  return sendResponse(
    res,
    constants.WEB_STATUS_CODE.OK,
    true,
    'SYNC_ATTRIBUTE_SUCCESS',
    result,
    null,
  );
}




}
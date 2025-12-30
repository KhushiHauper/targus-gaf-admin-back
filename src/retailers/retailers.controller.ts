import {
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
  Delete,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { RetailersService } from 'src/retailers/retailers.service';
import { AuthGuard } from '@nestjs/passport';
import { sendResponse } from 'src/services/common.services';
import { RETAILER, constants } from 'src/config/constant';
import { FileInterceptor } from '@nestjs/platform-express';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { Multer } from 'multer';
import { diskStorage } from 'multer';
import { extname } from 'path';

@Controller('/api/v1/retailer')
export class RetailersController {
  constructor(private readonly retailerService: RetailersService) {}

  @UseGuards(AuthGuard('jwt'))
  @Post()
  @UseInterceptors(
    FileInterceptor('feedConfiguration[file]', {
      storage: diskStorage({
        destination: './retailersFile',
        filename: (req, file, cb) => {
          const randomName = Array(32)
            .fill(null)
            .map(() => Math.round(Math.random() * 16).toString(16))
            .join('');
          cb(null, `${randomName}${extname(file.originalname)}`);
        },
      }),
    }),
  )
  async create(
    @Res() res: Response,
    @Req() req: any,
    @UploadedFile() file,
  ): Promise<any> {
    const result = await this.retailerService.create(req, file);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      RETAILER.CREATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('/retailerFileHeadersCheck')
  @UseInterceptors(
    FileInterceptor('feedConfiguration[file]', {
      storage: diskStorage({
        destination: './retailersFile',
        filename: (req, file, cb) => {
          const randomName = Array(32)
            .fill(null)
            .map(() => Math.round(Math.random() * 16).toString(16))
            .join('');
          cb(null, `${randomName}${extname(file.originalname)}`);
        },
      }),
    }),
  )
  async retailerFileHeadersCheck(
    @Res() res: Response,
    @Req() req: any,
    @UploadedFile() file,
  ): Promise<any> {
    const result = await this.retailerService.retailerFileHeadersCheck(
      req,
      file,
    );

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      RETAILER.RETAILER_FILE_CHECK,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  async getRetailers(
    @Query('page') page = 1,
    @Query('limit') limit = 10,
    @Query('sort') sort = 'retailerName',
    @Query('search') search = '',
    @Query('sortBy') sortBy = '',
    @Query('retailerRegion') retailerRegion?: string, // Use '?' to make it optional
    @Res() res?: Response,
    @Req() req?: any,
  ): Promise<any> {
    const result = await this.retailerService.getRetailers(
      page,
      limit,
      sort,
      search,
      sortBy,
      retailerRegion,
      req,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      RETAILER.GET,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('/retailerMapping/:id')
  async retailerMapping(@Res() res: Response, @Param('id') id: string) {
    const result = await this.retailerService.retailerMapping(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      RETAILER.MAPPING,
      result,
      null,
    );
  }





@UseGuards(AuthGuard('jwt'))
@Get('/getAllRetailerData/:id')
async getAllRetailerData(
  @Query('page') page = '1',
  @Query('limit') limit = '10',
  @Query('sort') sort = 'createdAt',
  @Query('search') search = '',
  @Query('sortBy') sortBy: string = 'desc',
  @Param('id') id: string,
  @Query('retailerRegionId') retailerRegionId: string,
  @Res() res: Response,
): Promise<any> {
  try {
  
    if (!id || !retailerRegionId) {
      return sendResponse(
        res,
        constants.WEB_STATUS_CODE.BAD_REQUEST,
        false,
        'Retailer ID and Region ID are required',
        null,
        null,
      );
    }

    
    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 10;

    // console.log('Controller params:', {
    //   id,
    //   retailerRegionId,
    //   page: pageNum,
    //   limit: limitNum,
    //   sort,
    //   search,
    //   sortBy
    // });

    const result = await this.retailerService.getAllRetailerData(
      pageNum,
      limitNum,
      sort,
      search,
      sortBy,
      id,
      retailerRegionId,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      RETAILER.RETAILER_DATA_GET,
      result,
      null,
    );
  } catch (error) {
    console.error('Controller error:', error);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.INTERNAL_SERVER_ERROR,
      false,
      'An error occurred while fetching retailer data',
      null,
      error.message,
    );
  }
}
  @UseGuards(AuthGuard('jwt'))
  @Get(':id')
  async getRetailerById(@Res() res: Response, @Param('id') id: string) {
    const result = await this.retailerService.getRetailerById(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      RETAILER.GET_SINGLE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch(':id')
  @UseInterceptors(
    FileInterceptor('feedConfiguration[file]', {
      storage: diskStorage({
        destination: './retailersFile',
        filename: (req, file, cb) => {
          const randomName = Array(32)
            .fill(null)
            .map(() => Math.round(Math.random() * 16).toString(16))
            .join('');
          cb(null, `${randomName}${extname(file.originalname)}`);
        },
      }),
    }),
  )
  async updateRetailerById(
    @Res() res: Response,
    @Param('id') id: string,
    @Req() req: any,
    @UploadedFile() file,
  ) {
    const result = await this.retailerService.updateRetailerById(id, req, file);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      RETAILER.UPDATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('/updateRetailerData/:id')
  async updateRetailerDataById(
    @Res() res: Response,
    @Param('id') id: string,
    @Req() req: any,
  ) {
    const result = await this.retailerService.updateRetailerDataById(id, req);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      RETAILER.RETAILER_DATA_UPDATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('/deleteRetailerData/:id')
  async deleteRetailerData(@Res() res: Response, @Param('id') id: string) {
    const result = await this.retailerService.deleteRetailerData(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      RETAILER.RETAILER_DATA_DELETE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('document/save/reseller-accesory')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads',
        filename: (req, file, cb) => {
          const randomName = Array(32)
            .fill(null)
            .map(() => Math.round(Math.random() * 16).toString(16))
            .join('');
          cb(null, `${randomName}${extname(file.originalname)}`);
        },
      }),
    }),
  )
  async documentSaveResellerAccesory(
    @UploadedFile() file,
    @Res() res: Response,
    @Req() req: any,
  ) {
    const result = await this.retailerService.documentSaveResellerAccesory(file, req);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      RETAILER.CREATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete(':id')
  async deleteRetailerById(
    @Res() res: Response,
    @Param('id') id: string,
  ): Promise<void> {
    await this.retailerService.deleteRetailerById(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      RETAILER.DELETE,
      '',
      null,
    );
  }
}

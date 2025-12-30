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
import { AccessoryService } from './accessory.service';
import { AuthGuard } from '@nestjs/passport';
import { FilesInterceptor } from '@nestjs/platform-express';
import { sendResponse } from 'src/services/common.services';
import { ACCESSORY, constants } from 'src/config/constant';
import { CreateAccessoryDto } from './dto/create-accessory.dto';
import { UpdateAccessoryDto } from './dto/update-accessory.dto';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { FileInterceptor } from '@nestjs/platform-express';
import { RegionGuard } from 'src/authentication/guards/region.guard';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const XLSX = require('xlsx');

@Controller('/api/v1/accessory')
export class AccessoryController {
  constructor(private readonly accessoryService: AccessoryService) {}

  @UseGuards(AuthGuard('jwt'))
  @Post()
  async create(
    @Body() createAccessoryDto: CreateAccessoryDto,
    @Res() res: Response,
  ): Promise<any> {
    const result = await this.accessoryService.create(createAccessoryDto);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ACCESSORY.CREATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('/matchedAccessory')
  async findMatchedAccessory(
    @Res() res: Response,
    @Query('category') category: string,
    @Query('subcategory') subcategory: string,
  ) {
    const result = await this.accessoryService.findMatchedAccessory(
      category,
      subcategory,
    );

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ACCESSORY.GET,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('/uploadImage')
  @UseInterceptors(
    FilesInterceptor('accessoryImages', 10, {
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
  async accessoryImageUpload(
    @Query('id') id?: any,
    @Res() res?: Response,
    @UploadedFiles() accessoryImage?,
  ): Promise<any> {
    const result = await this.accessoryService.accessoryImageUpload(
      id,
      accessoryImage,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ACCESSORY.UPLOAD,
      result,
      null,
    );
  }

  // @UseGuards(AuthGuard('jwt'))
  @Post('/accessories-mapping')
  async findMatchedAccessoryUsingSubcategory(
    @Res() res: Response,
    @Req() req: any,
  ) {
    if (!req.body.regionId) {
      req.body.regionId = await this.accessoryService.getDefaultRegionId();
    }

    const result =
      await this.accessoryService.findMatchedAccessoryUsingSubcategory(req);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ACCESSORY.GET,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete('/deleteImage/:id')
  async deleteImages(
    @Res() res: Response,
    @Param('id') id: string,
    @Query('imageId') imageId: any,
  ): Promise<any> {
    const result = await this.accessoryService.deleteImages(id, imageId);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ACCESSORY.DELETEIMAGE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete('/deleteImageAdd')
  async deleteImagesWhenAdd(
    @Res() res: Response,
    @Query('imageId') imageId: string,
  ): Promise<any> {
    const result = await this.accessoryService.deleteImagesWhenAdd(imageId);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ACCESSORY.DELETEIMAGE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'), RegionGuard)
  @Get()
  async getAccessories(
    @Query('page') page = 1,
    @Query('limit') limit = 10,
    @Query('sort') sort = 'accessoryName',
    @Query('search') search = '',
    @Query('sortBy') sortBy = '',
    @Query('status') status = '',
    @Query('category') category = '',
    @Query('subcategory') subcategory = '',
    @Query('region') queryRegion: string | string[] = [],
    @Query('productId') productId = '',
    @Query('regionId') regionId: string,
    @Query('retailerId') retailerId = '',
    @Query('pageSize') pageSize: number,
    @Query('brand') brand = "",
    @Res() res: Response,
    @Req() req: any,
  ): Promise<any> {

    const queryRegions = Array.isArray(queryRegion) 
  ? queryRegion 
  : (queryRegion ? queryRegion.split(',') : []);




    let filterRegion: string[] = [];

    if (req.regionIdFromReq && req.regionIdFromReq.length > 0) {

      if (queryRegions.length > 0) {

        filterRegion = queryRegions.filter(region =>
          req.regionIdFromReq.includes(region)
        );


        if (filterRegion.length === 0) {
          filterRegion = req.regionIdFromReq;
        }
      } else {

        filterRegion = req.regionIdFromReq;
      }
    } else {

      filterRegion = queryRegions;
    }


    const result = await this.accessoryService.getAccessories(
      page,
      limit,
      sort,
      search,
      sortBy,
      status,
      category ? category.split(',') : [],
      subcategory ? subcategory.split(',') : [],
      filterRegion,
      productId,
      regionId,
      retailerId,
      pageSize,
      brand ? brand.split(',') : [],
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ACCESSORY.GET,
      result,
      null,
    );
  }



  @UseGuards(AuthGuard('jwt'))
  @Get('/allbrand')
  async getAllBrand(
   
    @Query('limit') limit = 100,
    @Res() res: Response,
    @Req() req: any,
  ): Promise<any> {
   
    const result = await this.accessoryService.getAllBrand(
     limit
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ACCESSORY.GET,
      result,
      null,
    );
  }


  @UseGuards(AuthGuard('jwt'))
  @Get(':id')
  async getAccessoryById(@Res() res: Response, @Param('id') id: string) {
    const result = await this.accessoryService.getAccessoryById(id);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ACCESSORY.GET_SINGLE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete(':id')
  async deleteAccessory(
    @Res() res: Response,
    @Param('id') id: string,
  ): Promise<void> {
    await this.accessoryService.deleteAccessory(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ACCESSORY.DELETE,
      '',
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch(':id')
  async updateAccessoryById(
    @Res() res: Response,
    @Param('id') id: string,
    @Body() updateAccessoryDto: UpdateAccessoryDto,
  ) {
    const result = await this.accessoryService.updateAccessoryById(
      id,
      updateAccessoryDto,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ACCESSORY.UPDATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('document/upload')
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
  async uploadFile(@UploadedFile() file, @Res() res: Response) {
    // const result = await this.accessoryService.parseAndSaveData();

    // Replace 'your_file.xlsx' with the path to your Excel file
    const workbook = XLSX.readFile(file.path);
    const sheetName = workbook.SheetNames[0]; // Assuming you want to read the first sheet

    // Get worksheet data as an array of objects
    const worksheetData = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
      header: 1,
    });

    // Extract column names from the first row of the worksheet (assuming headers are in the first row)
    // const columnNames = Object.keys(worksheetData[0]);

    // Extract column names from the first row
    const columnNames = worksheetData[0];

    // const sheetName = 'MASTER';
    // const filterColumnName = 'CATEGORY LEVEL3';
    // const filterColumnValue = 'Backpacks';
    // // Get the worksheet
    // const workbook = XLSX.readFile(file.path);
    // const worksheet = workbook.Sheets[sheetName];

    // // Use XLSX.utils.sheet_to_json to convert the sheet to a JSON object
    // const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

    // // Find the column index for the filter column
    // const columnIndex = data[4].indexOf(filterColumnName);

    // // Filter rows based on the specified column value
    // const filteredRows = data.filter(
    //   (row) => row[columnIndex] === filterColumnValue,
    // );

    // // Include column names in the filtered data
    // const filteredDataWithHeaders = [data[4], ...filteredRows];

    // // Create a new workbook
    // const newWorkbook = XLSX.utils.book_new();
    // const newWorksheet = XLSX.utils.json_to_sheet(filteredDataWithHeaders);

    // // Add the worksheet to the new workbook
    // XLSX.utils.book_append_sheet(newWorkbook, newWorksheet, 'Filtered Data');

    // // Save the new workbook to a file
    // XLSX.writeFile(newWorkbook, `${filterColumnValue}.xlsx`);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ACCESSORY.GET,
      columnNames,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('document/save/accesory')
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
  async documentSaveAccesory(
    @UploadedFile() file,
    @Res() res: Response,
    @Req() req: any,
  ) {
    const result = await this.accessoryService.documentSaveAccesory(file, req);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ACCESSORY.CREATE,
      result,
      null,
    );
  }

  /* @UseGuards(AuthGuard('jwt'))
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
    const result = await this.accessoryService.documentSaveResellerAccesory(file, req);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ACCESSORY.CREATE,
      result,
      null,
    );
  } */

  @UseGuards(AuthGuard('jwt'))
  @Post('/convert-specifications')
  async convertSpecificationUsingPreviousUnit(
    @Res() res: Response,
    @Req() req: any,
  ) {
    const result =
      await this.accessoryService.convertSpecificationUsingPreviousUnit(req);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ACCESSORY.GET,
      result,
      null,
    );
  }

  @Post('/update-product-status')
  async updateProductStatusFromShopify(
    @Res() res: Response,
    @Req() req: any,
  ) {
    const result =
      await this.accessoryService.updateProductStatusFromShopify(req.body);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ACCESSORY.GET,
      result,
      null,
    );
  }
}

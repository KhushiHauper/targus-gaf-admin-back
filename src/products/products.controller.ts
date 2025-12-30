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
import { ProductsService } from './products.service';
import { AuthGuard } from '@nestjs/passport';
import { FilesInterceptor } from '@nestjs/platform-express';
import { sendResponse } from 'src/services/common.services';
import { PRODUCT, MAPPING, constants } from 'src/config/constant';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { diskStorage } from 'multer';
// import path, { extname } from 'path';
import * as path from 'path';
import { extname } from 'path';
import { AccessoryService } from 'src/accessory/accessory.service';
import { FileInterceptor } from '@nestjs/platform-express';
import { RegionGuard } from 'src/authentication/guards/region.guard';
import { Cron, CronExpression } from '@nestjs/schedule';
const XLSX = require('xlsx');

@Controller('/api/v1/product')
export class ProductsController {
  constructor(
    private readonly productsService: ProductsService,
    private readonly accessoryService: AccessoryService,
  ) {}

  @UseGuards(AuthGuard('jwt'))
  @Post()
  async create(
    @Body() createProductDto: CreateProductDto,
    @Res() res: Response,
  ): Promise<any> {
    const result = await this.productsService.create(createProductDto);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.CREATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
@Get('/search')
async productSearch(
  @Query('searchparams') searchparams: string, 
  @Res() res: Response,
) {
  try {
    // Validate searchparams
    if (!searchparams || searchparams.trim() === '') {
      return sendResponse(
        res,
        constants.WEB_STATUS_CODE.BAD_REQUEST,
        false,
        PRODUCT.INVALID_SEARCH_PARAMS,
        null,
        null
      );
    }
    // console.log(searchparams, "searchparams")
    const result = await this.productsService.productSearch(searchparams);
    
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.SEARCH_SUCCESS,
      result,
      null,
    );
  } catch (error) {
    console.error('Product search error:', error);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.INTERNAL_SERVER_ERROR,
      false,
      PRODUCT.SEARCH_ERROR,
      null,
      error.message
    );
  }
}

  // @UseGuards(AuthGuard('jwt'))
  @Post('/verify/attributeData')
  async verifyAttributeData(
    @Res() res: Response,
    @Req() req: any,
  ): Promise<any> {
    const result = await this.productsService.verifyAttributeData(req);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.VERIFY,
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
        limits: {
      fileSize: 10 * 1024 * 1024, // 10 MB in bytes
    },
    }),
  )
  async uploadFiles(@UploadedFile() file, @Res() res: Response) {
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
    const columnNames = worksheetData[1];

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
      PRODUCT.GET,
      columnNames,
      null,
    );
  }


  // @UseGuards(AuthGuard('jwt'))
  @Post('/scrapingNoteb')
  async getProductDataFromNoteb(
    @Res() res: Response,
    @Req() req: any,
  ): Promise<any> {
    const result = await this.productsService.getProductDataFromNoteb(req);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.PDF,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('/searchUrl')
  async getSearchUrlByScrap(
    @Res() res: Response,
    @Req() req: any,
  ): Promise<any> {
    const result = await this.productsService.getSearchUrlByScrap(req);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.PDF,
      result,
      null,
    );
  }

  // @UseGuards(AuthGuard('jwt'))
  @Post('/scrapingHPPDF')
  async scrapingHPPDF(@Res() res: Response, @Req() req: any): Promise<any> {
    const result = await this.productsService.scrapingHPPDF(req);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.GET_SINGLE,
      result,
      null,
    );
  }

  @Post('/scrapingLenovoProduct')
  async scrapingLenovoSearchProduct(
    @Res() res: Response,
    @Req() req: any,
  ): Promise<any> {
    const result = await this.productsService.scrapingLenovoSearchProduct(req);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.GET_SINGLE,
      result,
      null,
    );
  }

  // @UseGuards(AuthGuard('jwt'))
  @Get('/productListIcecat/:searchparams/:brand')
  async getProductIcecat(
    @Res() res: Response,
    @Req() req: any,
    @Param('searchparams') searchparams: string,
    @Param('brand') brand: string,
  ): Promise<any> {
    const result = await this.productsService.getProductIcecat(
      searchparams,
      brand,
    );

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.GET,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('/scrapping')
  async getProductDataFromScrap(
    @Res() res: Response,
    @Req() req: any,
  ): Promise<any> {
    const saveToDbFlag = true; // Always save to DB
    const result: any = await this.productsService.getProductDataFromScrap(
      req,
      saveToDbFlag,
    );

    if (result?.isStopScraping) {
      return sendResponse(
        res,
        constants.WEB_STATUS_CODE.OK,
        false,
        PRODUCT.SCRAPDISABLE,
        null,
        null,
      );
    }
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.CREATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('/uploadImage')
  @UseInterceptors(
    FilesInterceptor('productImages', 10, {
      storage: diskStorage({
        destination: './uploads',
        filename: (req, file, cb) => {
          const randomName = Array(32)
            .fill(null)
            .map(() => Math.round(Math.random() * 16).toString(16))
            .join('');
          cb(null, `${randomName}${path.extname(file.originalname)}`);
        },
      }),
    }),
  )
  async productImageUpload(
    @Query('id') id?: any,
    @Res() res?: Response,
    @UploadedFiles() productImage?,
  ): Promise<any> {
    const result = await this.productsService.productImageUpload(
      id,
      productImage,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.UPLOAD,
      result,
      null,
    );
  }

  // @UseGuards(AuthGuard('jwt'))
  @Get('/mapping')
  async getMapping(
    @Query('productId') productId: string,
    @Query('regionId') regionId: string,
    @Query('retailerId') retailerId: string,
    @Query('page') page: number,
    @Query('pageSize') pageSize: number,
    @Query('subcategory') subcategory = '',
    @Res() res: Response,
  ): Promise<any> {
    if (!regionId) {
      regionId = await this.accessoryService.getDefaultRegionId();
    }

    const result = await this.productsService.getMapping(
      productId,
      regionId,
      retailerId,
      page,
      pageSize,
      subcategory ? subcategory.split(',') : [],
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      MAPPING.GET,
      result,
      null,
    );
  }

  // @UseGuards(AuthGuard('jwt'))
  @Get('/getSingleProductFromShopify/:id')
  async getSingleProductFromShopify(
    @Res() res: Response,
    @Req() req: any,
    @Param('id') id: string,
    @Query('regionId') regionId: string,
    @Query('languageId') languageId: string,
  ): Promise<any> {
    if (!regionId) {
      regionId = await this.accessoryService.getDefaultRegionId();
    }
    const result = await this.productsService.getSingleProductFromShopify(
      id,
      regionId,
      languageId,
    );

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.GET_SINGLE,
      result,
      null,
    );
  }

  // @UseGuards(AuthGuard('jwt'))
  @Get('/getPagesFromShopify/:id')
  async getPagesFromShopify(
    @Res() res: Response,
    @Req() req: any,
    @Param('id') id: string,
    @Query('regionId') regionId: string,
  ): Promise<any> {
    if (!regionId) {
      regionId = await this.accessoryService.getDefaultRegionId();
    }
    const result = await this.productsService.getPagesFromShopify(id, regionId);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.PAGE_GET,
      result,
      null,
    );
  }

  // @UseGuards(AuthGuard('jwt'))
  @Get('/seed/getPagesFromShopify/:id')
  async getPagesFromShopifySeed(
    @Res() res: Response,
    @Req() req: any,
    @Param('id') id: string,
  ): Promise<any> {
    if (!id) {
      id = await this.accessoryService.getDefaultRegionId();
    }
    const result = await this.productsService.getPagesFromShopifySeed(id);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.PAGE_SEED,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('/storefront/:region')
  async getProductFromStoreFront(
    @Res() res: Response,
    @Param('region') region: string,
    @Query('search') search = '',
  ) {
    if (!region) {
      region = await this.accessoryService.getDefaultRegionId();
    }
    const result = await this.productsService.getProductFromStoreFront(
      region,
      search,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.GET,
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
    const result = await this.productsService.deleteImages(id, imageId);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.DELETEIMAGE,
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
    const result = await this.productsService.deleteImagesWhenAdd(imageId);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.DELETEIMAGE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'), RegionGuard)
  @Get()
  async getProducts(
    @Query('page') page = 1,
    @Query('limit') limit = 10,
    @Query('sort') sort = 'productName',
    @Query('search') search = '',
    @Query('sortBy') sortBy = '',
    @Query('status') status = '',
    @Query('category') category = '',
    @Query('subcategory') subcategory = '',
    @Query('region') queryRegion: string | string[] = [],


    @Query('brand') brand = "",
    @Res() res: Response,
    @Req() req: any,
  ): Promise<any> {
    // if (!region) {
    //   region = await this.accessoryService.getDefaultRegionId();
    // }
  

    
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

   

    const result = await this.productsService.getProductsTest(
      page,
      limit,
      sort,
      search,
      sortBy,
      status,
      category ? category.split(',') : [],
      subcategory ? subcategory.split(',') : [],
      filterRegion,
      brand ? brand.split(',') : [],
    );
    
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.GET,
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
   
    const result = await this.productsService.getAllBrand(
     limit
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.GET,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':id')
  async getProductById(@Res() res: Response, @Param('id') id: string) {
    const result = await this.productsService.getProductById(id);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.GET_SINGLE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete(':id')
  async deleteProduct(
    @Res() res: Response,
    @Param('id') id: string,
  ): Promise<void> {
    await this.productsService.deleteProduct(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.DELETE,
      '',
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch(':id')
  async updateProductById(
    @Res() res: Response,
    @Param('id') id: string,
    @Body() updateProductDto: UpdateProductDto,
  ) {
    const result = await this.productsService.updateProductById(
      id,
      updateProductDto,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.UPDATE,
      result,
      null,
    );
  }

  @Post('document/hp/product')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads',
        filename: (req, file, cb) => {
          const randomName = Array(32)
            .fill(null)
            .map(() => Math.round(Math.random() * 16).toString(16))
            .join('');
          cb(null, `${randomName}${path.extname(file.originalname)}`);
        },
      }),
    }),
  )
  async uploadFile(@UploadedFile() file) {
    const modelNumbers = await this.productsService.readAndProcessXLSX(file);
    return { modelNumbers };
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('document/save/product')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads',
        filename: (req, file, cb) => {
          const randomName = Array(32)
            .fill(null)
            .map(() => Math.round(Math.random() * 16).toString(16))
            .join('');
          cb(null, `${randomName}${path.extname(file.originalname)}`);
        },
      }),
    }),
  )
  async documentSaveProduct(
    @UploadedFile() file,
    @Res() res: Response,
    @Req() req: any,
  ) {
    const saveToDbFlag = true; // Always save to DB
    const result = await this.productsService.documentSaveProducts(
      file,
      
      req,
      // saveToDbFlag,
    );
    // console.log(result, 'result');
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.CREATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('document/save/product/check')
  async checkScraping(@Res() res: Response, @Req() req: any) {
    const saveToDbFlag = false; // Always save to DB

    const filePath = path.join(
      __dirname,
      '..',
      '..',
      '..',
      'GAF_BULK_UPLOAD_(8).xlsx',
    );

    const testRequest = {
      body: {
        regions: ['657058bb1472b5d7f2902a81'],
        attributesArray: [
          {
            attributeName: 'AC adapter power',
            unit: {
              _id: '65e04ce71b1999c3ff7a36e6',
              name: 'Watt',
              symbol: 'W',
              unitType: 'power',
              regions: [
                '65d87a231472b5d7f290799a',
                '657058fa1472b5d7f2902a96',
                '657058bb1472b5d7f2902a81',
              ],
              createdBy: '654b77372dca69e405dd87cb',
              status: 'active',
              isSelected: true,
              isCustom: false,
              supportedValues: [
                { value: '10', _id: '65fb6de0f84c24edd70472c4' },
                { value: '100', _id: '65fb6de0f84c24edd70472c5' },
                { value: '120', _id: '65fb6de0f84c24edd70472c6' },
              ],
              createdAt: '2024-02-29T09:22:47.020Z',
              updatedAt: '2024-03-20T23:14:40.420Z',
              __v: 0,
            },
          },
          {
            attributeName: 'Display diagonal',
            unit: {
              _id: '65e04ce41b1999c3ff7a361c',
              name: 'Inch',
              symbol: 'in',
              unitType: 'length',
              regions: [
                '65d87a231472b5d7f290799a',
                '657058fa1472b5d7f2902a96',
                '657058bb1472b5d7f2902a81',
              ],
              createdBy: '654b77372dca69e405dd87cb',
              status: 'active',
              isSelected: true,
              isCustom: false,
              supportedValues: [
                { value: '10', _id: '65e04d141472b5d7f290a8f4' },
                { value: '12', _id: '65e04d141472b5d7f290a8f5' },
                { value: '15', _id: '65e04d141472b5d7f290a8f6' },
              ],
              createdAt: '2024-02-29T09:22:44.134Z',
              updatedAt: '2024-02-29T09:23:32.509Z',
              __v: 0,
            },
          },
          {
            attributeName: 'Display resolution',
            unit: {
              _id: '65e04ce41b1999c3ff7a361c',
              name: 'Inch',
              symbol: 'in',
              unitType: 'length',
              regions: [
                '65d87a231472b5d7f290799a',
                '657058fa1472b5d7f2902a96',
                '657058bb1472b5d7f2902a81',
              ],
              createdBy: '654b77372dca69e405dd87cb',
              status: 'active',
              isSelected: true,
              isCustom: false,
              supportedValues: [
                { value: '10', _id: '65e04d141472b5d7f290a8f4' },
                { value: '12', _id: '65e04d141472b5d7f290a8f5' },
                { value: '15', _id: '65e04d141472b5d7f290a8f6' },
              ],
              createdAt: '2024-02-29T09:22:44.134Z',
              updatedAt: '2024-02-29T09:23:32.509Z',
              __v: 0,
            },
          },
          {
            attributeName: 'DisplayPorts quantity',
            unit: {
              _id: '65fb6e79f84c24edd70472ee',
              name: 'PORTS',
              symbol: 'PORTS',
              unitType: 'CONNECTION PORTS',
              regions: [
                '65d87a231472b5d7f290799a',
                '657058fa1472b5d7f2902a96',
                '657058bb1472b5d7f2902a81',
              ],
              createdBy: '654b77372dca69e405dd87cb',
              status: 'active',
              supportedValues: [
                { value: '1', _id: '65fb6e79f84c24edd70472ef' },
                { value: '3', _id: '65fb6e79f84c24edd70472f0' },
                { value: '4', _id: '65fb6e79f84c24edd70472f1' },
              ],
              isSelected: true,
              isCustom: true,
              createdAt: '2024-03-20T23:17:13.586Z',
              updatedAt: '2024-03-20T23:17:13.586Z',
              __v: 0,
            },
          },
          {
            attributeName: 'HDMI ports quantity ',
            unit: {
              _id: '65fb6e79f84c24edd70472ee',
              name: 'PORTS',
              symbol: 'PORTS',
              unitType: 'CONNECTION PORTS',
              regions: [
                '65d87a231472b5d7f290799a',
                '657058fa1472b5d7f2902a96',
                '657058bb1472b5d7f2902a81',
              ],
              createdBy: '654b77372dca69e405dd87cb',
              status: 'active',
              supportedValues: [
                { value: '1', _id: '65fb6e79f84c24edd70472ef' },
                { value: '3', _id: '65fb6e79f84c24edd70472f0' },
                { value: '4', _id: '65fb6e79f84c24edd70472f1' },
              ],
              isSelected: true,
              isCustom: true,
              createdAt: '2024-03-20T23:17:13.586Z',
              updatedAt: '2024-03-20T23:17:13.586Z',
              __v: 0,
            },
          },
          {
            attributeName: 'Charging port type',
            unit: {
              _id: '65fb6e79f84c24edd70472ee',
              name: 'PORTS',
              symbol: 'PORTS',
              unitType: 'CONNECTION PORTS',
              regions: [
                '65d87a231472b5d7f290799a',
                '657058fa1472b5d7f2902a96',
                '657058bb1472b5d7f2902a81',
              ],
              createdBy: '654b77372dca69e405dd87cb',
              status: 'active',
              supportedValues: [
                { value: '1', _id: '65fb6e79f84c24edd70472ef' },
                { value: '3', _id: '65fb6e79f84c24edd70472f0' },
                { value: '4', _id: '65fb6e79f84c24edd70472f1' },
              ],
              isSelected: true,
              isCustom: true,
              createdAt: '2024-03-20T23:17:13.586Z',
              updatedAt: '2024-03-20T23:17:13.586Z',
              __v: 0,
            },
          },
          {
            attributeName: 'Cable lock slot type',
            unit: {
              _id: '65fb6e79f84c24edd70472ee',
              name: 'PORTS',
              symbol: 'PORTS',
              unitType: 'CONNECTION PORTS',
              regions: [
                '65d87a231472b5d7f290799a',
                '657058fa1472b5d7f2902a96',
                '657058bb1472b5d7f2902a81',
              ],
              createdBy: '654b77372dca69e405dd87cb',
              status: 'active',
              supportedValues: [
                { value: '1', _id: '65fb6e79f84c24edd70472ef' },
                { value: '3', _id: '65fb6e79f84c24edd70472f0' },
                { value: '4', _id: '65fb6e79f84c24edd70472f1' },
              ],
              isSelected: true,
              isCustom: true,
              createdAt: '2024-03-20T23:17:13.586Z',
              updatedAt: '2024-03-20T23:17:13.586Z',
              __v: 0,
            },
          },
          {
            attributeName: 'Cable lock slot',
            unit: {
              _id: '65fb6e79f84c24edd70472ee',
              name: 'PORTS',
              symbol: 'PORTS',
              unitType: 'CONNECTION PORTS',
              regions: [
                '65d87a231472b5d7f290799a',
                '657058fa1472b5d7f2902a96',
                '657058bb1472b5d7f2902a81',
              ],
              createdBy: '654b77372dca69e405dd87cb',
              status: 'active',
              supportedValues: [
                { value: '1', _id: '65fb6e79f84c24edd70472ef' },
                { value: '3', _id: '65fb6e79f84c24edd70472f0' },
                { value: '4', _id: '65fb6e79f84c24edd70472f1' },
              ],
              isSelected: true,
              isCustom: true,
              createdAt: '2024-03-20T23:17:13.586Z',
              updatedAt: '2024-03-20T23:17:13.586Z',
              __v: 0,
            },
          },
          {
            attributeName: 'Connectors',
            unit: {
              _id: '65fb6e79f84c24edd70472ee',
              name: 'PORTS',
              symbol: 'PORTS',
              unitType: 'CONNECTION PORTS',
              regions: [
                '65d87a231472b5d7f290799a',
                '657058fa1472b5d7f2902a96',
                '657058bb1472b5d7f2902a81',
              ],
              createdBy: '654b77372dca69e405dd87cb',
              status: 'active',
              supportedValues: [
                { value: '1', _id: '65fb6e79f84c24edd70472ef' },
                { value: '3', _id: '65fb6e79f84c24edd70472f0' },
                { value: '4', _id: '65fb6e79f84c24edd70472f1' },
              ],
              isSelected: true,
              isCustom: true,
              createdAt: '2024-03-20T23:17:13.586Z',
              updatedAt: '2024-03-20T23:17:13.586Z',
              __v: 0,
            },
            icecatName: 'Bluetooth',
          },
          {
            attributeName: 'Number of USB-A Ports',
            unit: {
              _id: '65fb6e79f84c24edd70472ee',
              name: 'PORTS',
              symbol: 'PORTS',
              unitType: 'CONNECTION PORTS',
              regions: [
                '65d87a231472b5d7f290799a',
                '657058fa1472b5d7f2902a96',
                '657058bb1472b5d7f2902a81',
              ],
              createdBy: '654b77372dca69e405dd87cb',
              status: 'active',
              supportedValues: [
                { value: '1', _id: '65fb6e79f84c24edd70472ef' },
                { value: '3', _id: '65fb6e79f84c24edd70472f0' },
                { value: '4', _id: '65fb6e79f84c24edd70472f1' },
              ],
              isSelected: true,
              isCustom: true,
              createdAt: '2024-03-20T23:17:13.586Z',
              updatedAt: '2024-03-20T23:17:13.586Z',
              __v: 0,
            },
            icecatName: 'USB 3.2 Gen 1 (3.1 Gen 1) Type-A ports quantity',
          },
          {
            attributeName: 'Number of USB-C Ports',
            unit: {
              _id: '65fb6e79f84c24edd70472ee',
              name: 'PORTS',
              symbol: 'PORTS',
              unitType: 'CONNECTION PORTS',
              regions: [
                '65d87a231472b5d7f290799a',
                '657058fa1472b5d7f2902a96',
                '657058bb1472b5d7f2902a81',
              ],
              createdBy: '654b77372dca69e405dd87cb',
              status: 'active',
              supportedValues: [
                { value: '1', _id: '65fb6e79f84c24edd70472ef' },
                { value: '3', _id: '65fb6e79f84c24edd70472f0' },
                { value: '4', _id: '65fb6e79f84c24edd70472f1' },
              ],
              isSelected: true,
              isCustom: true,
              createdAt: '2024-03-20T23:17:13.586Z',
              updatedAt: '2024-03-20T23:17:13.586Z',
              __v: 0,
            },
            icecatName: 'USB 3.2 Gen 2 (3.1 Gen 2) Type-C ports quantity',
          },
          {
            attributeName: 'Depth',
            unit: {
              _id: '65e04ce41b1999c3ff7a361c',
              name: 'Inch',
              symbol: 'in',
              unitType: 'length',
              regions: [
                '65d87a231472b5d7f290799a',
                '657058fa1472b5d7f2902a96',
                '657058bb1472b5d7f2902a81',
              ],
              createdBy: '654b77372dca69e405dd87cb',
              status: 'active',
              isSelected: true,
              isCustom: false,
              supportedValues: [
                { value: '10', _id: '65e04d141472b5d7f290a8f4' },
                { value: '12', _id: '65e04d141472b5d7f290a8f5' },
                { value: '15', _id: '65e04d141472b5d7f290a8f6' },
              ],
              createdAt: '2024-02-29T09:22:44.134Z',
              updatedAt: '2024-02-29T09:23:32.509Z',
              __v: 0,
            },
          },
        ],
        brand: req.body.brand,
        singleScrapCheck: req.body.singleScrapCheck,
        // other necessary fields for the request
      },
    };

    const result = await this.productsService.checkScraping(
      filePath,
      testRequest,
      saveToDbFlag,
    );

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.SCRAPERCHECK,
      result,
      null,
    );
  }

  // @Cron(CronExpression.EVERY_HOUR)
  // async handleCron(@Res() res: Response) {
  //   const saveToDbFlag = false; // Always save to DB

  //   const filePath = path.join(
  //     __dirname,
  //     '..',
  //     '..',
  //     '..',
  //     'GAF_BULK_UPLOAD_(8).xlsx',
  //   );

  //   const testRequest = {
  //     body: {
  //       regions: ['657058bb1472b5d7f2902a81'],
  //       attributesArray: [
  //         {
  //           attributeName: 'AC adapter power',
  //           unit: {
  //             _id: '65e04ce71b1999c3ff7a36e6',
  //             name: 'Watt',
  //             symbol: 'W',
  //             unitType: 'power',
  //             regions: [
  //               '65d87a231472b5d7f290799a',
  //               '657058fa1472b5d7f2902a96',
  //               '657058bb1472b5d7f2902a81',
  //             ],
  //             createdBy: '654b77372dca69e405dd87cb',
  //             status: 'active',
  //             isSelected: true,
  //             isCustom: false,
  //             supportedValues: [
  //               { value: '10', _id: '65fb6de0f84c24edd70472c4' },
  //               { value: '100', _id: '65fb6de0f84c24edd70472c5' },
  //               { value: '120', _id: '65fb6de0f84c24edd70472c6' },
  //             ],
  //             createdAt: '2024-02-29T09:22:47.020Z',
  //             updatedAt: '2024-03-20T23:14:40.420Z',
  //             __v: 0,
  //           },
  //         },
  //         {
  //           attributeName: 'Display diagonal',
  //           unit: {
  //             _id: '65e04ce41b1999c3ff7a361c',
  //             name: 'Inch',
  //             symbol: 'in',
  //             unitType: 'length',
  //             regions: [
  //               '65d87a231472b5d7f290799a',
  //               '657058fa1472b5d7f2902a96',
  //               '657058bb1472b5d7f2902a81',
  //             ],
  //             createdBy: '654b77372dca69e405dd87cb',
  //             status: 'active',
  //             isSelected: true,
  //             isCustom: false,
  //             supportedValues: [
  //               { value: '10', _id: '65e04d141472b5d7f290a8f4' },
  //               { value: '12', _id: '65e04d141472b5d7f290a8f5' },
  //               { value: '15', _id: '65e04d141472b5d7f290a8f6' },
  //             ],
  //             createdAt: '2024-02-29T09:22:44.134Z',
  //             updatedAt: '2024-02-29T09:23:32.509Z',
  //             __v: 0,
  //           },
  //         },
  //         {
  //           attributeName: 'Display resolution',
  //           unit: {
  //             _id: '65e04ce41b1999c3ff7a361c',
  //             name: 'Inch',
  //             symbol: 'in',
  //             unitType: 'length',
  //             regions: [
  //               '65d87a231472b5d7f290799a',
  //               '657058fa1472b5d7f2902a96',
  //               '657058bb1472b5d7f2902a81',
  //             ],
  //             createdBy: '654b77372dca69e405dd87cb',
  //             status: 'active',
  //             isSelected: true,
  //             isCustom: false,
  //             supportedValues: [
  //               { value: '10', _id: '65e04d141472b5d7f290a8f4' },
  //               { value: '12', _id: '65e04d141472b5d7f290a8f5' },
  //               { value: '15', _id: '65e04d141472b5d7f290a8f6' },
  //             ],
  //             createdAt: '2024-02-29T09:22:44.134Z',
  //             updatedAt: '2024-02-29T09:23:32.509Z',
  //             __v: 0,
  //           },
  //         },
  //         {
  //           attributeName: 'DisplayPorts quantity',
  //           unit: {
  //             _id: '65fb6e79f84c24edd70472ee',
  //             name: 'PORTS',
  //             symbol: 'PORTS',
  //             unitType: 'CONNECTION PORTS',
  //             regions: [
  //               '65d87a231472b5d7f290799a',
  //               '657058fa1472b5d7f2902a96',
  //               '657058bb1472b5d7f2902a81',
  //             ],
  //             createdBy: '654b77372dca69e405dd87cb',
  //             status: 'active',
  //             supportedValues: [
  //               { value: '1', _id: '65fb6e79f84c24edd70472ef' },
  //               { value: '3', _id: '65fb6e79f84c24edd70472f0' },
  //               { value: '4', _id: '65fb6e79f84c24edd70472f1' },
  //             ],
  //             isSelected: true,
  //             isCustom: true,
  //             createdAt: '2024-03-20T23:17:13.586Z',
  //             updatedAt: '2024-03-20T23:17:13.586Z',
  //             __v: 0,
  //           },
  //         },
  //         {
  //           attributeName: 'HDMI ports quantity ',
  //           unit: {
  //             _id: '65fb6e79f84c24edd70472ee',
  //             name: 'PORTS',
  //             symbol: 'PORTS',
  //             unitType: 'CONNECTION PORTS',
  //             regions: [
  //               '65d87a231472b5d7f290799a',
  //               '657058fa1472b5d7f2902a96',
  //               '657058bb1472b5d7f2902a81',
  //             ],
  //             createdBy: '654b77372dca69e405dd87cb',
  //             status: 'active',
  //             supportedValues: [
  //               { value: '1', _id: '65fb6e79f84c24edd70472ef' },
  //               { value: '3', _id: '65fb6e79f84c24edd70472f0' },
  //               { value: '4', _id: '65fb6e79f84c24edd70472f1' },
  //             ],
  //             isSelected: true,
  //             isCustom: true,
  //             createdAt: '2024-03-20T23:17:13.586Z',
  //             updatedAt: '2024-03-20T23:17:13.586Z',
  //             __v: 0,
  //           },
  //         },
  //         {
  //           attributeName: 'Charging port type',
  //           unit: {
  //             _id: '65fb6e79f84c24edd70472ee',
  //             name: 'PORTS',
  //             symbol: 'PORTS',
  //             unitType: 'CONNECTION PORTS',
  //             regions: [
  //               '65d87a231472b5d7f290799a',
  //               '657058fa1472b5d7f2902a96',
  //               '657058bb1472b5d7f2902a81',
  //             ],
  //             createdBy: '654b77372dca69e405dd87cb',
  //             status: 'active',
  //             supportedValues: [
  //               { value: '1', _id: '65fb6e79f84c24edd70472ef' },
  //               { value: '3', _id: '65fb6e79f84c24edd70472f0' },
  //               { value: '4', _id: '65fb6e79f84c24edd70472f1' },
  //             ],
  //             isSelected: true,
  //             isCustom: true,
  //             createdAt: '2024-03-20T23:17:13.586Z',
  //             updatedAt: '2024-03-20T23:17:13.586Z',
  //             __v: 0,
  //           },
  //         },
  //         {
  //           attributeName: 'Cable lock slot type',
  //           unit: {
  //             _id: '65fb6e79f84c24edd70472ee',
  //             name: 'PORTS',
  //             symbol: 'PORTS',
  //             unitType: 'CONNECTION PORTS',
  //             regions: [
  //               '65d87a231472b5d7f290799a',
  //               '657058fa1472b5d7f2902a96',
  //               '657058bb1472b5d7f2902a81',
  //             ],
  //             createdBy: '654b77372dca69e405dd87cb',
  //             status: 'active',
  //             supportedValues: [
  //               { value: '1', _id: '65fb6e79f84c24edd70472ef' },
  //               { value: '3', _id: '65fb6e79f84c24edd70472f0' },
  //               { value: '4', _id: '65fb6e79f84c24edd70472f1' },
  //             ],
  //             isSelected: true,
  //             isCustom: true,
  //             createdAt: '2024-03-20T23:17:13.586Z',
  //             updatedAt: '2024-03-20T23:17:13.586Z',
  //             __v: 0,
  //           },
  //         },
  //         {
  //           attributeName: 'Cable lock slot',
  //           unit: {
  //             _id: '65fb6e79f84c24edd70472ee',
  //             name: 'PORTS',
  //             symbol: 'PORTS',
  //             unitType: 'CONNECTION PORTS',
  //             regions: [
  //               '65d87a231472b5d7f290799a',
  //               '657058fa1472b5d7f2902a96',
  //               '657058bb1472b5d7f2902a81',
  //             ],
  //             createdBy: '654b77372dca69e405dd87cb',
  //             status: 'active',
  //             supportedValues: [
  //               { value: '1', _id: '65fb6e79f84c24edd70472ef' },
  //               { value: '3', _id: '65fb6e79f84c24edd70472f0' },
  //               { value: '4', _id: '65fb6e79f84c24edd70472f1' },
  //             ],
  //             isSelected: true,
  //             isCustom: true,
  //             createdAt: '2024-03-20T23:17:13.586Z',
  //             updatedAt: '2024-03-20T23:17:13.586Z',
  //             __v: 0,
  //           },
  //         },
  //         {
  //           attributeName: 'Connectors',
  //           unit: {
  //             _id: '65fb6e79f84c24edd70472ee',
  //             name: 'PORTS',
  //             symbol: 'PORTS',
  //             unitType: 'CONNECTION PORTS',
  //             regions: [
  //               '65d87a231472b5d7f290799a',
  //               '657058fa1472b5d7f2902a96',
  //               '657058bb1472b5d7f2902a81',
  //             ],
  //             createdBy: '654b77372dca69e405dd87cb',
  //             status: 'active',
  //             supportedValues: [
  //               { value: '1', _id: '65fb6e79f84c24edd70472ef' },
  //               { value: '3', _id: '65fb6e79f84c24edd70472f0' },
  //               { value: '4', _id: '65fb6e79f84c24edd70472f1' },
  //             ],
  //             isSelected: true,
  //             isCustom: true,
  //             createdAt: '2024-03-20T23:17:13.586Z',
  //             updatedAt: '2024-03-20T23:17:13.586Z',
  //             __v: 0,
  //           },
  //           icecatName: 'Bluetooth',
  //         },
  //         {
  //           attributeName: 'Number of USB-A Ports',
  //           unit: {
  //             _id: '65fb6e79f84c24edd70472ee',
  //             name: 'PORTS',
  //             symbol: 'PORTS',
  //             unitType: 'CONNECTION PORTS',
  //             regions: [
  //               '65d87a231472b5d7f290799a',
  //               '657058fa1472b5d7f2902a96',
  //               '657058bb1472b5d7f2902a81',
  //             ],
  //             createdBy: '654b77372dca69e405dd87cb',
  //             status: 'active',
  //             supportedValues: [
  //               { value: '1', _id: '65fb6e79f84c24edd70472ef' },
  //               { value: '3', _id: '65fb6e79f84c24edd70472f0' },
  //               { value: '4', _id: '65fb6e79f84c24edd70472f1' },
  //             ],
  //             isSelected: true,
  //             isCustom: true,
  //             createdAt: '2024-03-20T23:17:13.586Z',
  //             updatedAt: '2024-03-20T23:17:13.586Z',
  //             __v: 0,
  //           },
  //           icecatName: 'USB 3.2 Gen 1 (3.1 Gen 1) Type-A ports quantity',
  //         },
  //         {
  //           attributeName: 'Number of USB-C Ports',
  //           unit: {
  //             _id: '65fb6e79f84c24edd70472ee',
  //             name: 'PORTS',
  //             symbol: 'PORTS',
  //             unitType: 'CONNECTION PORTS',
  //             regions: [
  //               '65d87a231472b5d7f290799a',
  //               '657058fa1472b5d7f2902a96',
  //               '657058bb1472b5d7f2902a81',
  //             ],
  //             createdBy: '654b77372dca69e405dd87cb',
  //             status: 'active',
  //             supportedValues: [
  //               { value: '1', _id: '65fb6e79f84c24edd70472ef' },
  //               { value: '3', _id: '65fb6e79f84c24edd70472f0' },
  //               { value: '4', _id: '65fb6e79f84c24edd70472f1' },
  //             ],
  //             isSelected: true,
  //             isCustom: true,
  //             createdAt: '2024-03-20T23:17:13.586Z',
  //             updatedAt: '2024-03-20T23:17:13.586Z',
  //             __v: 0,
  //           },
  //           icecatName: 'USB 3.2 Gen 2 (3.1 Gen 2) Type-C ports quantity',
  //         },
  //         {
  //           attributeName: 'Depth',
  //           unit: {
  //             _id: '65e04ce41b1999c3ff7a361c',
  //             name: 'Inch',
  //             symbol: 'in',
  //             unitType: 'length',
  //             regions: [
  //               '65d87a231472b5d7f290799a',
  //               '657058fa1472b5d7f2902a96',
  //               '657058bb1472b5d7f2902a81',
  //             ],
  //             createdBy: '654b77372dca69e405dd87cb',
  //             status: 'active',
  //             isSelected: true,
  //             isCustom: false,
  //             supportedValues: [
  //               { value: '10', _id: '65e04d141472b5d7f290a8f4' },
  //               { value: '12', _id: '65e04d141472b5d7f290a8f5' },
  //               { value: '15', _id: '65e04d141472b5d7f290a8f6' },
  //             ],
  //             createdAt: '2024-02-29T09:22:44.134Z',
  //             updatedAt: '2024-02-29T09:23:32.509Z',
  //             __v: 0,
  //           },
  //         },
  //       ],
  //       brand: 'all',
  //       singleScrapCheck: false,
  //       // other necessary fields for the request
  //     },
  //   };

  //   const result = await this.productsService.checkScraping(
  //     filePath,
  //     testRequest,
  //     saveToDbFlag,
  //   );

  //   // You can optionally handle the result here if needed
  //   console.log('Cron job executed');

  //   return sendResponse(
  //     res,
  //     constants.WEB_STATUS_CODE.OK,
  //     true,
  //     PRODUCT.SCRAPERCHECK,
  //     result,
  //     null,
  //   );
  // }

  @UseGuards(AuthGuard('jwt'))
  @Get('document/scraperCheck')
  async checkScrapper(@Res() res: Response) {
    const result = await this.productsService.fetchScraperCheckData();

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.SCRAPERCHECK,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('document/update/scraperCheck')
  async updateScraperCheckStatus(@Res() res: Response, @Req() req: any) {
    const { _id, status } = req.body;
    await this.productsService.updateScraperCheckStatus(_id, status);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.SCRAPERSTATUSUPDATE,
      null,
      null,
    );
  }



  @UseGuards(AuthGuard('jwt'))
    @Post('/convert-specifications')
    async convertSpecificationUsingPreviousUnit(
      @Res() res: Response,
      @Req() req: any,
    ) {
      const result =
        await this.productsService.convertSpecificationUsingPreviousUnit(req);
  
      return sendResponse(
        res,
        constants.WEB_STATUS_CODE.OK,
        true,
        PRODUCT.GET,
        result,
        null,
      );
    }



}

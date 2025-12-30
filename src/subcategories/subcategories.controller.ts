import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { sendResponse } from 'src/services/common.services';
import { SUBCATEGORY, constants } from 'src/config/constant';
import { CreatesubcategoryDto } from './dto/create-category.dto';
import { UpdatesubcategoryDto } from './dto/update-category.dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { Multer } from 'multer';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { SubcategoriesService } from './subcategories.service';

@Controller('/api/v1/subcategories')
export class SubcategoriesController {
  constructor(private readonly subcategoriesService: SubcategoriesService) {}

  @UseGuards(AuthGuard('jwt'))
  @Post()
  async create(
    @Body() createsubcategoryDto: CreatesubcategoryDto,
    @Res() res: Response,
    @Req() req: any,
  ): Promise<any> {
    const result = await this.subcategoriesService.create(
      createsubcategoryDto,
      req,
    );

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      SUBCATEGORY.CREATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('/uploadImage')
  @UseInterceptors(
    FileInterceptor('subcategoryImage', {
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
  async uploadFile(
    @Query('id') id?: any,
    @Res() res?: Response,
    @UploadedFile() subcategoryImage?: any,
  ): Promise<any> {
    const result = await this.subcategoriesService.subcategoryImageUpload(
      id,
      subcategoryImage,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      SUBCATEGORY.UPLOAD,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete('/deleteImage/:id')
  async deleteImage(
    @Res() res: Response,
    @Param('id') id: string,
  ): Promise<any> {
    const result = await this.subcategoriesService.deleteImage(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      SUBCATEGORY.DELETEIMAGE,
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
    const result = await this.subcategoriesService.deleteImagesWhenAdd(imageId);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      SUBCATEGORY.DELETEIMAGE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  async getsubcategories(
    @Query('page') page = 1,
    @Query('limit') limit = 10,
    @Query('sort') sort = 'subcategoryName',
    @Query('search') search = '',
    @Query('sortBy') sortBy = '',
    @Res() res: Response,
  ): Promise<any> {
    const result = await this.subcategoriesService.getsubcategories(
      page,
      limit,
      sort,
      search,
      sortBy,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      SUBCATEGORY.GET,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':id')
  async getsubcategoryById(@Res() res: Response, @Param('id') id: string) {
    const result = await this.subcategoriesService.getsubcategoryById(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      SUBCATEGORY.GET_SINGLE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete(':id')
  async deletesubcategory(
    @Res() res: Response,
    @Param('id') id: string,
  ): Promise<void> {
    await this.subcategoriesService.deletesubcategory(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      SUBCATEGORY.DELETE,
      '',
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch(':id')
  async updatesubcategoryById(
    @Res() res: Response,
    @Param('id') id: string,
    @Body() updatesubcategoryDto: UpdatesubcategoryDto,
    @Req() req: any,
  ) {
    const result = await this.subcategoriesService.updatesubcategoryById(
      id,
      updatesubcategoryDto,
      req,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      SUBCATEGORY.UPDATE,
      result,
      null,
    );
  }
}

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
  UseGuards,
} from '@nestjs/common';
import { CategoriesService } from './categories.service';
import { AuthGuard } from '@nestjs/passport';
import { sendResponse } from 'src/services/common.services';
import { CATEGORY, constants } from 'src/config/constant';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Controller('/api/v1/categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @UseGuards(AuthGuard('jwt'))
  @Post()
  async create(
    @Body() createCategoryDto: CreateCategoryDto,
    @Res() res: Response,
    @Req() req: any,
  ): Promise<any> {
    const result = await this.categoriesService.create(createCategoryDto, req);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      CATEGORY.CREATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  async getCategories(
    @Query('page') page = 1,
    @Query('limit') limit = 10,
    @Query('sort') sort = 'categoryName',
    @Query('search') search = '',
    @Query('sortBy') sortBy = '',
    @Res() res: Response,
  ): Promise<any> {
    const result = await this.categoriesService.getCategories(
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
      CATEGORY.GET,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':id')
  async getCategoryById(@Res() res: Response, @Param('id') id: string) {
    const result = await this.categoriesService.getCategoryById(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      CATEGORY.GET_SINGLE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete(':id')
  async deleteCategory(
    @Res() res: Response,
    @Param('id') id: string,
  ): Promise<void> {
    await this.categoriesService.deleteCategory(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      CATEGORY.DELETE,
      '',
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch(':id')
  async updateCategoryById(
    @Res() res: Response,
    @Param('id') id: string,
    @Body() updateCategoryDto: UpdateCategoryDto,
    @Req() req: any,
  ) {
    const result = await this.categoriesService.updateCategoryById(
      id,
      updateCategoryDto,
      req,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      CATEGORY.UPDATE,
      result,
      null,
    );
  }
}

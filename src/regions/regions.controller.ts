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
import { RegionsService } from './regions.service';
import { CreateRegionDto } from './dto/create-region.dto';
import { REGION, constants } from 'src/config/constant';
import { sendResponse } from 'src/services/common.services';
import { AuthGuard } from '@nestjs/passport';
import { UpdateRegionDto } from './dto/update-region.dto';

@Controller('/api/v1/regions')
export class RegionsController {
  constructor(private readonly regionService: RegionsService) {}

  @UseGuards(AuthGuard('jwt'))
  @Post()
  async create(
    @Body() createRegionDto: CreateRegionDto,
    @Res() res: Response,
    @Req() req: Request,
  ): Promise<any> {
    const result = await this.regionService.create(createRegionDto, req);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      REGION.CREATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('/translations/:id')
  async getRegionsTranslationsById(
    @Res() res: Response,
    @Param('id') id: string,
    @Query('languageId') languageId: string,
  ) {
    if (id === 'undefined') {
      id = await this.regionService.getDefaultRegionId();
    }

    const result = await this.regionService.getRegionsTranslationsById(
      id,
      languageId,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      REGION.REGION_TRANSLATION,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  async getRegions(
    @Query('page') page = 1,
    @Query('limit') limit = 10,
    @Query('sort') sort = 'name',
    @Query('search') search = '',
    @Query('status') status = '',
    @Query('languageId') languageId = '',
    @Query('sortBy') sortBy = '',
    @Query('showNeutral') showNeutral = false,
    @Res() res: Response,
  ): Promise<any> {
    const result = await this.regionService.getRegions(
      page,
      limit,
      sort,
      search,
      status,
      languageId ? languageId.split(',') : [],
      sortBy,
      showNeutral
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      REGION.GET,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':id')
  async getRegionById(@Res() res: Response, @Param('id') id: string) {
    const result = await this.regionService.getRegionById(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      REGION.GET_SINGLE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete(':id')
  async deleteRegion(
    @Res() res: Response,
    @Param('id') id: string,
  ): Promise<void> {
    await this.regionService.deleteRegion(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      REGION.DELETE,
      '',
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch(':id')
  async updateRegionById(
    @Res() res: Response,
    @Param('id') id: string,
    @Body() updateRegionDto: UpdateRegionDto,
  ) {
    const result = await this.regionService.updateRegionById(
      id,
      updateRegionDto,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      REGION.UPDATE,
      result,
      null,
    );
  }
}

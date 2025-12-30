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
  UseGuards,
} from '@nestjs/common';
import { AttributesService } from './attributes.service';
import { AuthGuard } from '@nestjs/passport';
import { sendResponse } from 'src/services/common.services';
import { ATTRIBUTE, constants } from 'src/config/constant';
import { CreateAttributeDto } from './dto/create-attribute.dto';
import { UpdateAttributeDto } from './dto/update-attribute.dto';

@Controller('/api/v1/attributes')
export class AttributesController {
  constructor(private readonly attributesService: AttributesService) {}

  @UseGuards(AuthGuard('jwt'))
  @Post()
  async create(
    @Body() createAttributeDto: CreateAttributeDto,
    @Res() res: Response,
  ): Promise<any> {
    const result = await this.attributesService.create(createAttributeDto);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ATTRIBUTE.CREATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  async getAttributes(
    @Query('page') page = 1,
    @Query('limit') limit,
    @Query('sort') sort = 'attributeName',
    @Query('search') search = '',
    @Query('unit') unit = '',
    @Query('sortBy') sortBy = '',
    @Query('status') status = '',
    @Res() res: Response,
  ): Promise<any> {
    const result = await this.attributesService.getAttributes(
      page,
      limit,
      sort,
      search,
      unit ? unit.split(',') : [],
      sortBy,
      status,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ATTRIBUTE.GET,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':id')
  async getAttributeById(@Res() res: Response, @Param('id') id: string) {
    const result = await this.attributesService.getAttributeById(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ATTRIBUTE.GET_SINGLE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete(':id')
  async deleteAttribute(
    @Res() res: Response,
    @Param('id') id: string,
  ): Promise<void> {
    await this.attributesService.deleteAttribute(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ATTRIBUTE.DELETE,
      '',
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch(':id')
  async updateAttributeById(
    @Res() res: Response,
    @Param('id') id: string,
    @Body() updateAttributeDto: UpdateAttributeDto,
  ) {
    const result = await this.attributesService.updateAttributeById(
      id,
      updateAttributeDto,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ATTRIBUTE.UPDATE,
      result,
      null,
    );
  }
}

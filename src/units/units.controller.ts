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
import { UnitsService } from './units.service';
import { AuthGuard } from '@nestjs/passport';
import { CreateUnitDto } from './dto/create-unit.dto';
import { sendResponse } from 'src/services/common.services';
import { UNIT, constants } from 'src/config/constant';
import { UpdateUnitDto } from './dto/update-unit.dto';

@Controller('/api/v1/units')
export class UnitsController {
  constructor(private readonly unitsService: UnitsService) {}

  @UseGuards(AuthGuard('jwt'))
  @Post()
  async create(
    @Body() createUnitDto: CreateUnitDto,
    @Res() res: Response,
    @Req() req: Request,
  ): Promise<any> {
    const result = await this.unitsService.create(createUnitDto, req);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      UNIT.CREATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  async getUnits(
    @Query('page') page = 1,
    @Query('limit') limit = 10,
    @Query('sort') sort = 'name',
    @Query('search') search = '',
    @Query('status') status = '',
    @Query('region') region = '',
    @Query('sortBy') sortBy = '',
    @Res() res: Response,
  ): Promise<any> {
    const result = await this.unitsService.getUnits(
      page,
      limit,
      sort,
      search,
      status,
      region ? region.split(',') : [],
      sortBy,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      UNIT.GET,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('/all')
  async getUnitsFromDB(
    @Res() res: Response,
    @Query('search') search = '',
  ): Promise<any> {
    const result = await this.unitsService.getUnitsFromDB(search);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      UNIT.GET,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':id')
  async getUnitById(@Res() res: Response, @Param('id') id: string) {
    const result = await this.unitsService.getUnitById(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      UNIT.GET_SINGLE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete(':id')
  async deleteUnit(
    @Res() res: Response,
    @Param('id') id: string,
  ): Promise<void> {
    await this.unitsService.deleteUnit(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      UNIT.DELETE,
      '',
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch(':id')
  async updateUnitById(
    @Res() res: Response,
    @Param('id') id: string,
    @Body() updateUnitDto: UpdateUnitDto,
  ) {
    const result = await this.unitsService.updateUnitById(id, updateUnitDto);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      UNIT.UPDATE,
      result,
      null,
    );
  }
}

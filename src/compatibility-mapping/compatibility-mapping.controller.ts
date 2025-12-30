import {
  Body,
  Controller,
  Post,
  Res,
  Query,
  UseGuards,
  Get,
  Param,
  Delete,
  Req,
  Patch,
} from '@nestjs/common';
import { CompatibilityMappingService } from './compatibility-mapping.service';
import { sendResponse } from 'src/services/common.services';
import { COMPATIBILITY_MAPPING, constants } from 'src/config/constant';
import { AuthGuard } from '@nestjs/passport';

@Controller('api/v1/compatibility-mapping')
export class CompatibilityMappingController {
  constructor(
    private readonly compatibilityMappingService: CompatibilityMappingService,
  ) {}

  @UseGuards(AuthGuard('jwt'))
  @Post()
  async create(@Req() req: any, @Res() res: Response): Promise<any> {
    const result = await this.compatibilityMappingService.create(req.body);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      COMPATIBILITY_MAPPING.CREATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  async getCompatibilityList(
    @Query('page') page = 1,
    @Query('limit') limit,
    @Query('sort') sort = 'createdAt',
    @Query('sortBy') sortBy = '',
    @Res() res: Response,
  ): Promise<any> {
    const result = await this.compatibilityMappingService.getCompatibilityList(
      page,
      limit,
      sort,
      sortBy,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      COMPATIBILITY_MAPPING.GET,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch(':id')
  async updateCompatibilityById(
    @Req() req: any,
    @Res() res: Response,
    @Param('id') id: string,
  ) {
    const result =
      await this.compatibilityMappingService.updateCompatibilityById(
        id,
        req.body,
      );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      COMPATIBILITY_MAPPING.UPDATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete(':id')
  async deleteCompatibility(
    @Res() res: Response,
    @Param('id') id: string,
  ): Promise<void> {
    await this.compatibilityMappingService.deleteCompatibility(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      COMPATIBILITY_MAPPING.DELETE,
      '',
      null,
    );
  }
}

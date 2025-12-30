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
} from '@nestjs/common';
import { ContactUsDto } from 'src/lead/dto/lead.model.dto';
import { LeadService } from 'src/lead/lead.service';
import { sendResponse } from 'src/services/common.services';
import { LEAD, constants } from 'src/config/constant';
import { AuthGuard } from '@nestjs/passport';
import { RegionGuard } from 'src/authentication/guards/region.guard';

@Controller('/api/v1/lead')
export class LeadController {
  constructor(private readonly leadService: LeadService) {}

  @Post()
  async create(
    @Body() contactUsDto: ContactUsDto,
    @Res() res: Response,
  ): Promise<any> {
    const result = await this.leadService.create(contactUsDto);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      LEAD.CREATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'), RegionGuard)
  @Get()
  async getLeads(
    @Query('page') page: string = '1',
    @Query('limit') limit: string = '10',
    @Query('sort') sort: string = 'createdAt',
    @Query('search') search: string = '',
    @Query('sortBy') sortBy: string = 'desc',
    @Res() res: Response,
    @Req() req: any,
  ): Promise<any> {
    try {
      let regionId: any = null;

      // Properly check and assign regionId
      if (req.regionIdFromReq &&
        req.regionIdFromReq !== 'undefined' &&
        req.regionIdFromReq !== 'null' &&
        req.regionIdFromReq !== '') {
        regionId = req.regionIdFromReq;
      }


      // Convert string to number and validate
      const pageNum = parseInt(page, 10);
      const limitNum = parseInt(limit, 10);

      // Validation
      if (isNaN(pageNum) || pageNum < 1) {
        return sendResponse(
          res,
          constants.WEB_STATUS_CODE.BAD_REQUEST,
          false,
          'Invalid page number',
          null,
          null,
        );
      }

      if (isNaN(limitNum) || limitNum < 1 || limitNum > 100) {
        return sendResponse(
          res,
          constants.WEB_STATUS_CODE.BAD_REQUEST,
          false,
          'Invalid limit (must be between 1 and 100)',
          null,
          null,
        );
      }

      const result = await this.leadService.getLeads(
        pageNum,
        limitNum,
        sort,
        search,
        sortBy,
        regionId,
      );
      return sendResponse(
        res,
        constants.WEB_STATUS_CODE.OK,
        true,
        LEAD.GET,
        result,
        null,
      );
    } catch (error) {
      console.error('Error in getLeads controller:', error);
      return sendResponse(
        res,
        constants.WEB_STATUS_CODE.INTERNAL_SERVER_ERROR,
        false,
        'Failed to fetch leads',
        null,
        error.message,
      );
    }
  }


  @UseGuards(AuthGuard('jwt'))
  @Get(':id')
  async getLeadsById(@Res() res: Response, @Param('id') id: string) {
    const result = await this.leadService.getLeadsById(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      LEAD.GET_SINGLE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete(':id')
  async deleteLead(
    @Res() res: Response,
    @Param('id') id: string,
  ): Promise<void> {
    await this.leadService.deleteLead(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      LEAD.DELETE,
      '',
      null,
    );
  }
}

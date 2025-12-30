import { MappingService } from './mapping.service';
import { AuthGuard } from '@nestjs/passport';
import { MAPPING, constants } from 'src/config/constant';
import { sendResponse } from 'src/services/common.services';
import { Controller, Post, Res, UseGuards, Req } from '@nestjs/common';

@Controller('/api/v1/mapping')
export class MappingController {
  constructor(private readonly mappingService: MappingService) {}

  @UseGuards(AuthGuard('jwt'))
  @Post()
  async create(@Req() req: any, @Res() res: Response): Promise<any> {
    const result = await this.mappingService.create(req);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      MAPPING.CREATE,
      result,
      null,
    );
  }
}

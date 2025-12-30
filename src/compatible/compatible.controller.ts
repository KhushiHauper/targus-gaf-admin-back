import { Controller, UseGuards, Body, Post, Res, Req} from '@nestjs/common';
import { CompatibleService } from './compatible.service';
import { AuthGuard } from '@nestjs/passport';
import { sendResponse } from 'src/services/common.services';
import { PRODUCT, MAPPING, constants } from 'src/config/constant';
import { CreateCompatibleDto } from './dto/create-compatible.dto';

@Controller('/api/v1/compatible')
export class CompatibleController {
  constructor(private readonly compatibleService: CompatibleService) {}

  @UseGuards(AuthGuard('jwt'))
  @Post('check')
  async create(
    @Body() createCompatibleDto: CreateCompatibleDto,
    @Res() res: Response,
  ): Promise<any> {
    
    const result = await this.compatibleService.checkProductAccessoryCompatibility(createCompatibleDto.productId, createCompatibleDto.modelNumber, createCompatibleDto.regionId);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PRODUCT.CREATE,
      result,
      null,
    );
  }

}

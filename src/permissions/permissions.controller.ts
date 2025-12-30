import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { PermissionsService } from './permissions.service';
import { PermissionRequestDto } from './dto/permission-request.dto';
import { AuthGuard } from '@nestjs/passport';
import { sendResponse } from 'src/services/common.services';
import { PERMISSION, constants } from 'src/config/constant';

@Controller('/api/v1/permissions')
export class PermissionsController {  
  constructor(private readonly permissionService: PermissionsService) {}

  //Get static data for permission
  @Get('/viewPermissionStaticData')
  async viewPermissionStaticData(@Res() res: Response) {
    const result = await this.permissionService.viewPermissionStaticData();
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PERMISSION.STATIC_PERMISSION,
      result,
      null,
    );
  }

  //Request for permission
  @UseGuards(AuthGuard('jwt'))
  @Post()
  async createPermissionRequest(
    @Body() permissionRequestDto: PermissionRequestDto,
    @Req() req: any,
    @Res() res: Response,
  ) {
    const userId = req.user._id;
    await this.permissionService.createPermissionRequest(
      permissionRequestDto,
      userId,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PERMISSION.REQUEST_SENT,
      '',
      null,
    );
  }

  //Get all permissoins request
  @UseGuards(AuthGuard('jwt'))
  @Get()
  async getAllPermissionRequests(
    @Res() res: Response,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
    @Query('sort') sort: string = 'createdAt',
    @Query('sortBy') sortBy: string = '',
  ) {
    const result = await this.permissionService.getAllPermissionRequests(
      page,
      limit,
      sort,
      sortBy,
    );

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PERMISSION.GET_ALL_REQUEST,
      result,
      null,
    );
  }

  //Accept Request
  @UseGuards(AuthGuard('jwt'))
  @Post('/:id')
  async acceptPermissionRequest(@Param('id') id: string, @Res() res: Response) {
    await this.permissionService.acceptPermissionRequest(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PERMISSION.REQUEST_ACCEPT,
      '',
      null,
    );
  }

  //Reject Request
  @UseGuards(AuthGuard('jwt'))
  @Post('/reject/:id')
  async rejectPermissionRequest(@Param('id') id: string, @Res() res: Response) {
    await this.permissionService.rejectPermissionRequest(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      PERMISSION.REQUEST_REJECT,
      '',
      null,
    );
  }
}

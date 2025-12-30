import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
  Delete,
} from '@nestjs/common';
import { RolesService } from './roles.service';
import { AuthGuard } from '@nestjs/passport';
import { sendResponse } from 'src/services/common.services';
import { ROLE, constants } from 'src/config/constant';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';

@Controller('/api/v1/roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @UseGuards(AuthGuard('jwt'))
  @Post()
  async create(
    @Body() createRoleDto: CreateRoleDto,
    @Res() res: Response,
    @Req() req: any,
  ): Promise<any> {
    const result = await this.rolesService.create(createRoleDto, req);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ROLE.CREATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  async getRoles(
    @Query('page') page = 1,
    @Query('limit') limit = 10,
    @Query('sort') sort = 'roleName',
    @Query('search') search = '',
    @Query('sortBy') sortBy = '',
    @Res() res: Response,
  ): Promise<any> {
    const result = await this.rolesService.getRoles(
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
      ROLE.GET,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':id')
  async getRoleById(@Res() res: Response, @Param('id') id: string) {
    const result = await this.rolesService.getRoleById(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ROLE.GET_SINGLE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch(':id')
  async updateRoleById(
    @Res() res: Response,
    @Param('id') id: string,
    @Body() updateRoleDto: UpdateRoleDto,
    @Req() req: any,
  ) {
    const result = await this.rolesService.updateRoleById(
      id,
      updateRoleDto,
      req,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ROLE.UPDATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete(':id')
  async deleteRoleById(
    @Res() res: Response,
    @Param('id') id: string,
  ): Promise<void> {
    await this.rolesService.deleteRoleById(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      ROLE.DELETE,
      '',
      null,
    );
  }
}

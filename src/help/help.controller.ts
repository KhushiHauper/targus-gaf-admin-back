import {
  Controller,
  Post,
  Body,
  Res,
  Patch,
  UseInterceptors,
  UploadedFiles,
  Delete,
  Query,
  Get,
  Param,
  UseGuards,
} from '@nestjs/common';
import { HelpService } from './help.service';
import { sendResponse } from 'src/services/common.services';
import { HELP, constants } from 'src/config/constant';
import { FilesInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { AuthGuard } from '@nestjs/passport';

@Controller('/api/v1/help')
export class HelpController {
  constructor(private readonly helpService: HelpService) {}

  @UseGuards(AuthGuard('jwt'))
  @Post()
  async create(@Body() helpDto: any, @Res() res: Response) {
    try {
      const result = await this.helpService.create(helpDto);
      return sendResponse(
        res,
        constants.WEB_STATUS_CODE.OK,
        true,
        HELP.CREATE,
        result,
        null,
      );
    } catch (error) {
      console.error('Error creating help entry:', error.message);
      throw error;
    }
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('/uploadDoc')
  @UseInterceptors(
    FilesInterceptor('files', 10, {
      storage: diskStorage({
        destination: './uploads',
        filename: (req, file, cb) => {
          const randomName = Array(32)
            .fill(null)
            .map(() => Math.round(Math.random() * 16).toString(16))
            .join('');
          cb(null, `${randomName}${extname(file.originalname)}`);
        },
      }),
    }),
  )
  async upload(@Res() res?: Response, @UploadedFiles() files?): Promise<any> {
    const result = await this.helpService.uploadDoc(files);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      HELP.UPLOAD,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete('/deleteDoc')
  async deleteDoc(
    @Res() res: Response,
    @Query('imageId') imageId: string,
    @Query('id') id?: any,
  ): Promise<any> {
    const result = await this.helpService.deleteDoc(imageId, id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      HELP.DELETEIMAGE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  async getHelps(
    @Query('page') page = 1,
    @Query('limit') limit,
    @Query('sort') sort = 'createdAt',
    @Query('search') search = '',
    @Query('sortBy') sortBy = '',
    @Res() res: Response,
  ): Promise<any> {
    const result = await this.helpService.getHelps(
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
      HELP.GET,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':id')
  async getHelpById(@Res() res: Response, @Param('id') id: string) {
    const result = await this.helpService.getHelpById(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      HELP.GET_SINGLE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete(':id')
  async deleteHelp(
    @Res() res: Response,
    @Param('id') id: string,
  ): Promise<void> {
    await this.helpService.deleteHelp(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      HELP.DELETE,
      '',
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch(':id')
  async updateHelpById(
    @Res() res: Response,
    @Param('id') id: string,
    @Body() updateRoleDto: any,
  ) {
    const result = await this.helpService.updateHelpById(id, updateRoleDto);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      HELP.UPDATE,
      result,
      null,
    );
  }
}

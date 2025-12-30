import {
  Controller,
  Get,
  Post,
  Body,
  Res,
  Query,
  Param,
  Delete,
  Patch,
  UseGuards,
  HttpException,
  HttpStatus,
  Req,
} from '@nestjs/common';
import { LanguageService } from '../language/language.service';
import { Response } from 'express';
import { sendResponse } from 'src/services/common.services';
import { constants } from 'src/config/constant';
import { LANGUAGE } from '../config/constant';
import { UpdateLanguageDto } from './dto/update-language.dto';
import { AuthGuard } from '@nestjs/passport';

@Controller('api/v1/languages')
export class LanguageController {
  constructor(private readonly languageService: LanguageService) {}

  @UseGuards(AuthGuard('jwt'))
  @Post()
  async createLanguage(@Res() res: Response, @Req() req: any) {
    try {
      const result = await this.languageService.createLanguage(req);
      return sendResponse(
        res,
        constants.WEB_STATUS_CODE.OK,
        true,
        LANGUAGE.CREATE,
        result,
        null,
      );
    } catch (error) {
      if (error.code === 11000) {
        throw new HttpException('Duplicate found', HttpStatus.OK);
      }
    }
  }

  @UseGuards(AuthGuard('jwt'))
  @Get()
  async getLanguages(
    @Query('page') page = 1,
    @Query('limit') limit = 10,
    @Query('sort') sort = 'languageName',
    @Query('search') search = '',
    @Query('status') status = '',
    @Query('sortBy') sortBy = '',
    @Res() res: Response,
  ): Promise<any> {
    const result = await this.languageService.getLanguages(
      page,
      limit,
      sort,
      search,
      status,
      sortBy,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      LANGUAGE.GET,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('/google')
  async getLanguagesFromGoogle(
    @Res() res: Response,
    @Query('search') search = '',
  ): Promise<any> {
    const result = await this.languageService.getLanguagesFromGoogle(search);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      LANGUAGE.GET,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete(':id')
  async deleteLanguage(
    @Res() res: Response,
    @Param('id') id: string,
  ): Promise<void> {
    await this.languageService.deleteLanguage(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      LANGUAGE.DELETE,
      '',
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('')
  async updateLanguage(@Req() req: any, @Res() res: Response) {
    try {
      const result = await this.languageService.updateLanguage(req);
      return sendResponse(
        res,
        constants.WEB_STATUS_CODE.OK,
        true,
        LANGUAGE.UPDATE,
        result,
        null,
      );
    } catch (error) {
      if (error.code === 11000) {
        throw new HttpException('Duplicate found', HttpStatus.OK);
      }
    }
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('/update-status/:id')
  async updateLanguageStatus(
    @Param('id') id: string,
    @Body() updateLanguageDto: UpdateLanguageDto,
    @Res() res: Response,
  ) {
    const result = await this.languageService.updateLanguageStatus(
      id,
      updateLanguageDto.status,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      LANGUAGE.STATUS_UPDATE,
      result,
      null,
    );
  }
}

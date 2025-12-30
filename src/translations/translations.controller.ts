import {
  Body,
  Controller,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { TranslationsService } from './translations.service';
import { UpdateTranslationDto } from './dto/update-translation.dto';
import { sendResponse } from 'src/services/common.services';
import { GENERAL, TRANSLATION, constants } from 'src/config/constant';
import { AuthGuard } from '@nestjs/passport';

@Controller('api/v1/translations')
export class TranslationController {
  constructor(private readonly translationService: TranslationsService) {}

  @UseGuards(AuthGuard('jwt'))
  @Post()
  async createTranslation(
    @Body('labelText') labelText: string,
    @Body('description') description: string,
    @Body('translations') translations: any,
    @Res() res: Response,
  ): Promise<any> {
    try {
      const result = await this.translationService.createTranslation(
        labelText,
        description,
        translations,
      );
      return sendResponse(
        res,
        constants.WEB_STATUS_CODE.OK,
        true,
        TRANSLATION.CREATE,
        result,
        null,
      );
    } catch (error) {
      if (error.code === 11000) {
        throw new HttpException('Duplicate found', HttpStatus.OK);
      } else {
        return sendResponse(
          res,
          constants.WEB_STATUS_CODE.OK,
          false,
          GENERAL.GENERAL,
          null,
          error,
        );
      }
    }
  }
  @UseGuards(AuthGuard('jwt'))
  @Post('/getTranslationByGoogle')
  async getTranslationByGoogleAPI(
    @Body('labelText') labelText: string,
    @Body('allLanguages') allLanguages: any,
    @Res() res: Response,
  ) {
    const result = await this.translationService.getTranslationByGoogleAPI(
      labelText,
      allLanguages,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      TRANSLATION.GET_SINGLE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':id')
  async getTranslationById(@Res() res: Response, @Param('id') id: string) {
    const result = await this.translationService.getTranslationById(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      TRANSLATION.GET_SINGLE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete(':id')
  async deleteTranslationById(@Res() res: Response, @Param('id') id: string) {
    await this.translationService.deleteTranslationById(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      TRANSLATION.DELETE,
      '',
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch(':id')
  async updateTranslationById(
    @Res() res: Response,
    @Param('id') id: string,
    @Body() updateTranslationDto: UpdateTranslationDto,
  ) {
    try {
      const result = await this.translationService.updateTranslationById(
        id,
        updateTranslationDto,
      );
      return sendResponse(
        res,
        constants.WEB_STATUS_CODE.OK,
        true,
        TRANSLATION.UPDATE,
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
  async getTranslations(
    @Res() res: Response,
    @Query('page') page = 1,
    @Query('limit') limit = 10,
    @Query('sort') sort = 'labelText',
    @Query('search') labelText = '',
    @Query('sortBy') sortBy = '',
  ) {
    const result = await this.translationService.getTranslations(
      page,
      limit,
      sort,
      labelText,
      sortBy,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      TRANSLATION.GET,
      result,
      null,
    );
  }
}

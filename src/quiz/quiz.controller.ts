import {
  Controller,
  Res,
  Post,
  Get,
  Req,
  Param,
  Patch,
  Query,
  Delete,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
} from '@nestjs/common';
import { QuizService } from 'src/quiz/quiz.service';
import { sendResponse } from 'src/services/common.services';
import { QUIZ, constants } from 'src/config/constant';
import { FilesInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { AuthGuard } from '@nestjs/passport';
import { extname } from 'path';
import { RegionGuard } from 'src/authentication/guards/region.guard';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const querystring = require('querystring');

@Controller('/api/v1/quiz')
export class QuizController {
  constructor(private readonly quizService: QuizService) {}

  @UseGuards(AuthGuard('jwt'))
  @Post()
  async create(@Res() res: Response, @Req() req: any): Promise<any> {
    const result = await this.quizService.create(req);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      QUIZ.CREATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'), RegionGuard)
  @Get()
  async get(
    @Query('page') page = 1,
    @Query('limit') limit = 10,
    @Query('sort') sort = 'createdAt',
    @Query('search') search = '',
    @Query('sortBy') sortBy = '',
    @Query('regionId') regionId: string,
    @Res() res: Response,
    @Req() req: any,
  ): Promise<any> {
    if (req.regionIdFromReq) {
      regionId = req.regionIdFromReq;
    }
    const result = await this.quizService.get(
      page,
      limit,
      sort,
      search,
      sortBy,
      regionId,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      QUIZ.GET,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Get(':id')
  async getQuizById(@Res() res: Response, @Param('id') id: string) {
    const decodedString = querystring.decode(id);
    const key = Object.keys(decodedString)[0];
    const result = await this.quizService.getQuizById(key);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      QUIZ.GET_SINGLE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Post('/upload')
  @UseInterceptors(
    FilesInterceptor('quizImage', 10, {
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
  async quizImageUpload(
    @Res() res?: Response,
    @UploadedFiles() quizImage?,
  ): Promise<any> {
    const result = await this.quizService.quizImageUpload(quizImage);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      QUIZ.UPLOAD,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete('/deleteImage/:id')
  async deleteImages(
    @Res() res: Response,
    @Param('id') id: string,
    @Query('imageId') imageId: any,
  ): Promise<any> {
    const result = await this.quizService.deleteImages(id, imageId);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      QUIZ.DELETEIMAGE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete('/deleteImageAdd')
  async deleteImagesWhenAdd(
    @Res() res: Response,
    @Query('imageId') imageId: string,
  ): Promise<any> {
    const result = await this.quizService.deleteImagesWhenAdd(imageId);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      QUIZ.DELETEIMAGE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch(':id')
  async updateQuizById(
    @Res() res: Response,
    @Param('id') id: string,
    @Req() req: any,
  ) {
    const result = await this.quizService.updateQuizById(id, req);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      QUIZ.UPDATE,
      result,
      null,
    );
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete(':id')
  async deleteQuiz(
    @Res() res: Response,
    @Param('id') id: string,
  ): Promise<void> {
    await this.quizService.deleteQuiz(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      QUIZ.DELETE,
      '',
      null,
    );
  }
}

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
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { sendResponse } from 'src/services/common.services';
import { GENERAL, constants } from 'src/config/constant';
import { Response } from 'express';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { User, UserDocument } from './user.schema';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AuthGuard } from '@nestjs/passport';
import { AUTHENTICATION } from '../config/constant';
import { AuthenticationService } from './authentication.service';
import {
  CreateUserDto,
  ForgotPasswordDto,
  ResetPasswordDto,
} from './dto/user.dto';
import { UpdateUserDto } from './dto/user-update.dto';
@Controller('/api/v1')
export class AuthenticationController {
  constructor(
    @InjectModel(User.name) private readonly User: Model<UserDocument>,
    private readonly authenticationService: AuthenticationService,
  ) {}

  //Login
  @Post('/admin/login')
  async login(@Res() res: Response, @Req() req: any): Promise<any> {
    const { email, password } = req.body;
    const result: any = await this.authenticationService.login(email, password);

    if (result.response === 'Invalid credentials') {
      return sendResponse(
        res,
        constants.WEB_STATUS_CODE.OK,
        false,
        result.response,
        '',
        null,
      );
    }
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      AUTHENTICATION.LOGIN_SUCCESS,
      result,
      null,
    );
  }

  //Token Verification
  @UseGuards(AuthGuard('jwt'))
  @Get('/checkSession')
  async tokenVerification(@Res() res: Response, @Req() req: any): Promise<any> {
    const currentUser = await this.User.findOne({
      _id: req.user._id,
      deletedAt: null,
      'overview.status': 'active',
    });
    if (!currentUser) {
      throw new HttpException('User not found', HttpStatus.OK);
    }
    currentUser.token = req?.headers?.authorization?.split(' ')[1];
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      AUTHENTICATION.USER_GET_SUCCESS,
      currentUser,
      null,
    );
  }

  //Permissoin Access
  @UseGuards(AuthGuard('jwt'))
  @Post('/permissionAccess')
  async userPermissionAccess(
    @Res() res: Response,
    @Req() req: any,
  ): Promise<any> {
    await this.authenticationService.userPermissionAccess(req);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      AUTHENTICATION.PEMISSION_ACCESS,
      '',
      null,
    );
  }

  //Forgot-password
  @Post('/forgot-password')
  async forgotPassword(
    @Body() forgotPasswordDto: ForgotPasswordDto,
    @Res() res: Response,
  ): Promise<any> {
    await this.authenticationService.forgotPassword(forgotPasswordDto.email);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      AUTHENTICATION.MAIL_SENT_SUCESSFULLY,
      '',
      null,
    );
  }

  //Reset password
  @Post('/reset-password')
  async resetPassword(
    @Body() resetPasswordDto: ResetPasswordDto,
    @Req() req: any,
    @Res() res: Response,
  ): Promise<any> {
    await this.authenticationService.findByResetPasswordToken(
      resetPasswordDto,
      req,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      AUTHENTICATION.PASSWORD_RESET,
      '',
      null,
    );
  }

  //Add User
  @UseGuards(AuthGuard('jwt'))
  @Post('/add-user')
  async addUser(
    @Req() req: any,
    @Body() createUserDto: CreateUserDto,
    @Res() res: Response,
  ) {
    try {
      const result = await this.authenticationService.createUser(
        req,
        createUserDto,
      );

      return sendResponse(
        res,
        constants.WEB_STATUS_CODE.OK,
        true,
        AUTHENTICATION.USER_ADD,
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

  //Get Single User
  @UseGuards(AuthGuard('jwt'))
  @Get('/user/:id')
  async getUser(@Res() res: Response, @Param('id') userId: string) {
    const result = await this.authenticationService.getUser(userId);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      AUTHENTICATION.GET_SINGLE_USER,
      result,
      null,
    );
  }

  //Get All User
  @UseGuards(AuthGuard('jwt'))
  @Get('/users')
  async getUsers(
    @Res() res: Response,
    @Query('sort') sort = 'overview.firstName',
    @Query('search') search: string,
    @Query('page') page = 1,
    @Query('limit') limit = 10,
    @Query('filter') filter: string,
    @Query('sortBy') sortBy = '',
  ) {
    const options = {
      sort,
      search,
      page,
      limit,
      filter,
      sortBy,
    };

    const result = await this.authenticationService.getUsers(options);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      AUTHENTICATION.GET_USER,
      result,
      null,
    );
  }

  //Update User
  @UseGuards(AuthGuard('jwt'))
  @Patch('/user/:id')
  async updateUser(
    @Res() res: Response,
    @Param('id') id: string,
    @Body() updateUserDto: UpdateUserDto,
  ): Promise<any> {
    const result = await this.authenticationService.updateUser(
      id,
      updateUserDto,
    );

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      AUTHENTICATION.UPDATE_USER,
      result,
      null,
    );
  }

  //Update User 2FA
  @UseGuards(AuthGuard('jwt'))
  @Patch('/2FAuser/:id')
  async updateUser2FA(
    @Res() res: Response,
    @Param('id') id: string,
    @Req() req: any,
  ): Promise<any> {
    const result = await this.authenticationService.updateUser2FA(id, req.body);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      AUTHENTICATION.UPDATE_USER,
      result,
      null,
    );
  }

  // @UseGuards(AuthGuard('jwt'))
  @Post('/verify-2FA')
  async verify2FA(
    @Res() res: Response,
    @Body() body: { userId: string; code: string },
  ): Promise<any> {
    const { userId, code } = body;
    const result = await this.authenticationService.verify2FA(userId, code);

    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      AUTHENTICATION.LOGIN_SUCCESS,
      result,
      null,
    );
  }

  //Delete User
  @UseGuards(AuthGuard('jwt'))
  @Delete('/user/:id')
  async deleteUser(
    @Res() res: Response,
    @Param('id') id: string,
  ): Promise<void> {
    await this.authenticationService.deleteUser(id);
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      AUTHENTICATION.DELETE_USER,
      '',
      null,
    );
  }

  //Update Satus User
  @UseGuards(AuthGuard('jwt'))
  @Patch('/update-status/:id')
  async updateUserStatus(
    @Param('id') id: string,
    @Body() updateUserDto: UpdateUserDto,
    @Res() res: Response,
  ) {
    const result = await this.authenticationService.updateUserStatus(
      id,
      updateUserDto,
    );
    return sendResponse(
      res,
      constants.WEB_STATUS_CODE.OK,
      true,
      AUTHENTICATION.STATUS_UPDATE,
      result,
      null,
    );
  }
}

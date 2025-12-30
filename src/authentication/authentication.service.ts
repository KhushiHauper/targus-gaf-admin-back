import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { User, UserDocument } from './user.schema';
import { Model } from 'mongoose';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { MailService } from 'src/services/mail.service';
import { ResetPasswordDto } from './dto/user.dto';
import { formatDate } from 'src/services/common.services';
import { Role, RoleDocument } from 'src/roles/roles.schema';
// eslint-disable-next-line @typescript-eslint/no-var-requires
require('dotenv').config();

@Injectable()
export class AuthenticationService {
  constructor(
    @InjectModel(User.name) private User: Model<UserDocument>,
    @InjectModel(Role.name)
    private roleModel: Model<RoleDocument>,
    private readonly jwtService: JwtService,
    private readonly mailService: MailService,
  ) {}

  async login(email: any, password: any) {
    let user: any;
    // eslint-disable-next-line prefer-const
    user = await this.User.findOne({
      'overview.email': email,
    })
      .populate('overview.role')
      .lean();

    if (!user) {
      return new HttpException('Invalid credentials', HttpStatus.OK);
    }

    if (!(user.overview.status === 'active')) {
      throw new HttpException('This user is not active', HttpStatus.OK);
    }

    const isPasswordValid = await bcrypt.compare(
      password,
      user.overview.password,
    );

    if (!isPasswordValid) {
      return new HttpException('Invalid credentials', HttpStatus.OK);
    }
    // Check if 2FA is enabled
    if (user.is2FA) {
      // Generate a 6-digit random code
      const code = Math.floor(100000 + Math.random() * 900000).toString();

      await this.mailService.sendEmailFor2FA(user.overview.email, code);

      // Store the code in the user object
      await this.User.findByIdAndUpdate(
        user._id,
        { $set: { is2FACode: code } },
        { new: true },
      );

      return {
        userId: user._id,
        is2FA: true,
      };
    }

    const payload = {
      email: user.overview.email,
      sub: user._id,
    };
    const token = this.jwtService.sign(payload);

    const result: any = await this.User.findByIdAndUpdate(
      user._id,
      {
        $set: { lastLoginDate: formatDate(new Date()) },
      },
      { new: true },
    )
      .populate('overview.role')
      .lean();

    result.token = token;
    delete result.overview.createdAt;
    delete result.overview.updatedAt;
    delete result.overview.id;

    return result;
  }

  async verify2FA(userId: any, code: string) {
    // Retrieve the user based on userId
    const user = await this.User.findById(userId).lean();

    if (!user) {
      throw new HttpException('User not found', HttpStatus.NOT_FOUND);
    }

    // Check if the provided code matches the one stored in the user's object
    if (user.is2FACode !== code) {
      throw new HttpException('Invalid 2FA code', HttpStatus.FORBIDDEN);
    }

    // Generate a JWT token
    const payload = {
      email: user.overview.email,
      sub: user._id,
    };
    const token = this.jwtService.sign(payload);

    // Update the last login date and remove the 2FA code from the user's object
    const updatedUser: any = await this.User.findByIdAndUpdate(
      user._id,
      {
        $set: { lastLoginDate: formatDate(new Date()), is2FACode: null },
      },
      { new: true },
    ).lean();

    updatedUser.token = token;
    delete updatedUser.overview.createdAt;
    delete updatedUser.overview.updatedAt;
    delete updatedUser.overview.id;

    return updatedUser;
  }

  async findOne(_id: any) {
    const user = await this.User.findById(_id).populate('overview.role').lean();
    if (!user) {
      throw new HttpException('Invalid credentials', HttpStatus.OK);
    }
    return user;
  }

  async userPermissionAccess(req: any) {
    const permissions = req.body.activities.map(
      (activity: any) => `${req.body.name}:${activity}`,
    );

    const updatedUser = await this.User.findByIdAndUpdate(
      req.user._id,
      { $push: { permissions: { $each: permissions } } },
      { new: true },
    );

    return updatedUser;
  }

  async findByEmail(email: string): Promise<User> {
    return this.User.findOne({ 'overview.email': email }).lean();
  }

  async generateResetPasswordToken(): Promise<string> {
    const expiresIn = process.env.JWT_FORGOTPASSWORD_TOKEN_EXPIRY;
    const secret = process.env.JWT_secret;

    const token: any = this.jwtService.signAsync({}, { expiresIn, secret });
    return token;
  }

  async findByResetPasswordToken(
    resetPasswordDto: ResetPasswordDto,
    req: any,
  ): Promise<any> {
    const user: any = await this.User.findOne({
      'overview.email': req.query.email,
      resetPasswordToken: req.query.token,
      resetPasswordTokenExpiry: { $gte: Date.now() },
    }).lean();

    if (!user) {
      throw new HttpException('Invalid or expired token', HttpStatus.OK);
    }

    if (resetPasswordDto.password !== resetPasswordDto.confirmpassword) {
      throw new HttpException(
        'Password and confirmpassword is not match',
        HttpStatus.OK,
      );
    }
    if (user.overview.password) {
      const checkPassword = await bcrypt.compare(
        resetPasswordDto.password,
        user.overview.password,
      );

      if (checkPassword) {
        throw new HttpException(
          'Please choose a different password',
          HttpStatus.OK,
        );
      }
    }

    user.overview.password = await bcrypt.hash(resetPasswordDto.password, 10);
    user.resetPasswordToken = null;
    user.resetPasswordTokenExpiry = null;
    user.overview.status = 'active';
    await this.User.findByIdAndUpdate(user._id, user, { new: true });

    return;
  }

  async forgotPassword(email: string): Promise<any> {
    const user: any = await this.findByEmail(email);

    if (!user) {
      throw new HttpException('User not found', HttpStatus.OK);
    }

    const token = await this.generateResetPasswordToken();
    user.resetPasswordToken = token.toString();
    user.resetPasswordTokenExpiry = new Date(Date.now() + 3600000); // Token expires in 1 hour

    await this.User.findByIdAndUpdate(user._id, user, {
      new: true,
    });

    const userName = user?.overview?.firstName + ' ' + user?.overview?.lastName;
    console.log('userName', userName);
    const resetPasswordUrl = `${process.env.FRONTEND_URL}/auth/reset-password?email=${email}&token=${token}`;
    await this.mailService.sendPasswordResetEmail(
      email,
      resetPasswordUrl,
      userName,
    );
    return;
  }

  async createUser(req: any, createUserDto: any): Promise<User> {
    const userWithSameEmail = await this.User.findOne({
      'overview.email': req.body.overview.email,
    });
    if (userWithSameEmail) {
      if (userWithSameEmail.deletedAt !== null) {
        await this.User.findByIdAndDelete(userWithSameEmail._id);
      }
    }

    const role = await this.roleModel.findById(req.body.overview.role);
    createUserDto.permissions = role.permissions;
    const createdUser = new this.User(createUserDto);
    createdUser.createdBy = req.user._id;
    const user: any = await createdUser.save();

    const token = await this.generateResetPasswordToken();
    user.resetPasswordToken = token.toString();
    user.resetPasswordTokenExpiry = new Date(Date.now() + 86400000); // Token expires in 24 hours
    await this.User.findByIdAndUpdate(user._id, user, {
      new: true,
    });

    const resetPasswordUrl = `${process.env.FRONTEND_URL}/auth/reset-password?email=${user.overview.email}&token=${token}`;
    await this.mailService.sendPasswordforUser(
      user.overview.email,
      user.overview.firstName,
      resetPasswordUrl,
    );

    return;
  }

  async getUser(userId: string): Promise<User> {
    try {
      const user: any = await this.User.findById(userId)
        .populate('overview.role')
        .populate('overview.region', {
          shopify_shop: 0,
          shopify_api_access_token: 0,
        })
        .populate('overview.retailerForThisUser')
        .lean();
      if (!user) {
        throw new HttpException('User not found', HttpStatus.OK);
      }
      return user;
    } catch (error) {
      throw error;
    }
  }

  async getUsers(options): Promise<{ data: User[]; totalCount: number }> {
    try {
      const { sort, search, page, limit, filter, sortBy } = options;

      // Set up query and filters based on the provided options
      const filters = { deletedAt: null, isAdmin: false };
      const sortOptions: any = { createdAt: -1 };
      sortOptions[sort] = sortBy === 'asc' ? -1 : 1;

      if (search) {
        // Add search conditions to the query
        filters['overview.firstName'] = { $regex: search, $options: 'i' };
      }

      if (filter) {
        // Add filter conditions to the filters object
        filters['overview.status'] = filter;
      }

      const totalCount = await this.User.countDocuments(filters).exec();

      const data: any = await this.User.find(filters)
        .sort(sortOptions)
        .populate('overview.role')
        .populate('overview.region', {
          shopify_shop: 0,
          shopify_api_access_token: 0,
        })
        .populate('overview.retailerForThisUser')
        .skip((page - 1) * limit)
        .limit(limit)
        .exec();

      return { data, totalCount };
    } catch (error) {
      throw error;
    }
  }

  async updateUser(id: string, updateUserDto: any): Promise<any> {
    try {
      const user: any = await this.User.findById(id);

      if (!user) {
        throw new HttpException('User not found', HttpStatus.OK);
      }

      if (user.deletedAt !== null) {
        throw new HttpException('User deleted', HttpStatus.OK);
      }

      const role = await this.roleModel.findById(updateUserDto.overview.role);
      updateUserDto.permissions = role.permissions;

      updateUserDto.overview.password = user.overview.password;
      updateUserDto.overview.status = user.overview.status;

      const updatedUser = await this.User.findByIdAndUpdate(
        id,
        { $set: updateUserDto },
        {
          new: true,
        },
      );
      return updatedUser;
    } catch (error) {
      if (error.code === 11000) {
        throw new HttpException('Duplicate found', HttpStatus.OK);
      }
      throw error;
    }
  }


  async updateUser2FA(id: string, body: any): Promise<any> {
    try {
      const user = await this.User.findById(id);

      if (!user) {
        throw new HttpException('User not found', HttpStatus.OK);
      }

      if (user.deletedAt !== null) {
        throw new HttpException('User deleted', HttpStatus.OK);
      }

      const updatedUser = await this.User.findByIdAndUpdate(
        id,
        {
          $set: { is2FA: body.is2FA },
        },
        { new: true },
      );
      return updatedUser;
    } catch (error) {
      console.log(error);
      if (error.code === 11000) {
        throw new HttpException('Duplicate found', HttpStatus.OK);
      }
      throw error;
    }
  }

  async deleteUser(id: string): Promise<any> {
    try {
      const user = await this.User.findById(id);

      if (!user) {
        throw new HttpException('User not found', HttpStatus.OK);
      }

      if (user.deletedAt !== null) {
        throw new HttpException('User already deleted', HttpStatus.OK);
      }

      const deletedAt = new Date();
      await this.User.findByIdAndUpdate(id, { deletedAt });
      return;
    } catch (error) {
      throw error;
    }
  }

  async updateUserStatus(id: string, updateUserDto: any): Promise<any> {
    try {
      const user = await this.User.findById(id);

      if (!user) {
        throw new HttpException('User not found', HttpStatus.OK);
      }

      if (user.deletedAt !== null) {
        throw new HttpException('User already deleted', HttpStatus.OK);
      }

      const userData = await this.User.findByIdAndUpdate(
        id,
        { $set: { 'overview.status': updateUserDto.status } },
        { new: true },
      );

      return userData;
    } catch (error) {
      throw error;
    }
  }
}

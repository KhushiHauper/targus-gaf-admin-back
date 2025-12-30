import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { Permission, PermissionRequestDocument } from './permissions.schema';
import { Model } from 'mongoose';
import { InjectModel } from '@nestjs/mongoose';
import { PermissionRequestDto } from './dto/permission-request.dto';
import { User, UserDocument } from 'src/authentication/user.schema';
import * as permissionUrl from '../../permissionUrl.json';

@Injectable()
export class PermissionsService {
  constructor(
    @InjectModel(Permission.name)
    private readonly permission: Model<PermissionRequestDocument>,
    @InjectModel(User.name)
    private readonly User: Model<UserDocument>,
  ) {}

  async viewPermissionStaticData() {
    const str = JSON.stringify(permissionUrl);
    const obj: any = JSON.parse(str);

    return obj;
  }

  async createPermissionRequest(
    permissionRequestDto: PermissionRequestDto,
    userId: any,
  ) {
    const createdPermissionRequest = new this.permission(permissionRequestDto);
    createdPermissionRequest.userId = userId;
    return createdPermissionRequest.save();
  }

  async getAllPermissionRequests(
    page: number,
    limit: number,
    sort: string,
    sortBy: string,
  ) {
    const skip = (page - 1) * limit;

    const filter = {
      // status: 'pending',
    };

    const sortOptions = {};
    sortOptions[sort] = sortBy === 'asc' ? -1 : 1;

    const permissionQuery = this.permission
      .find(filter)
      .sort(sortOptions)
      .populate('userId', 'overview.email createdAt updatedAt')
      .skip(skip)
      .limit(limit);

    const permissionPromise = permissionQuery.exec();

    const totalCountPromise = this.permission.countDocuments(filter).exec();

    const [data, totalCount] = await Promise.all([
      permissionPromise,
      totalCountPromise,
    ]);

    return { data, totalCount };
  }

  async acceptPermissionRequest(id: string) {
    try {
      const permissionRequest = await this.permission.findById(id).exec();
      if (!permissionRequest) {
        throw new HttpException('Permission request not found', HttpStatus.OK);
      }

      if (!(permissionRequest.status === 'pending')) {
        throw new HttpException('Permission already accepted or rejected', HttpStatus.OK);
      }

      // Update the user's permission array
      const permissions = permissionRequest.activities.map(
        (activity: any) => `${permissionRequest.moduleName}:${activity}`,
      );
      await this.User.findByIdAndUpdate(
        permissionRequest.userId,
        { $push: { permissions: { $each: permissions } } },
        { new: true },
      );

      // Update the status of the permission request
      permissionRequest.status = 'accepted';
      return await permissionRequest.save();
    } catch (error) {
      throw error;
    }
  }

  async rejectPermissionRequest(id: string) {
    try {
      const permissionRequest = await this.permission.findById(id).exec();
      if (!permissionRequest) {
        throw new HttpException('Permission request not found', HttpStatus.OK);
      }

      if (!(permissionRequest.status === 'pending')) {
        throw new HttpException('Permission already accepted or rejected', HttpStatus.OK);
      }

      // Update the status of the permission request
      permissionRequest.status = 'rejected';
      return await permissionRequest.save();
    } catch (error) {
      throw error;
    }
  }
}

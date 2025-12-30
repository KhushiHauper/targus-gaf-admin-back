import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Role, RoleDocument } from './roles.schema';
import { Model } from 'mongoose';
import { formatDate } from 'src/services/common.services';
import { User, UserDocument } from 'src/authentication/user.schema';
import { Types } from 'mongoose';
@Injectable()
export class RolesService {
  constructor(
    @InjectModel(Role.name)
    private roleModel: Model<RoleDocument>,
    @InjectModel(User.name)
    private User: Model<UserDocument>,
  ) {}

  async create(createRoleDto: any, req: any): Promise<any> {
    try {
      createRoleDto.createdBy = req.user._id;
      const role: any = new this.roleModel(createRoleDto);
      return role.save();
    } catch (error) {
      throw error;
    }
  }

  async getRoles(
    page: number,
    limit: number,
    sort: string,
    search: string,
    sortBy: string,
  ): Promise<any> {
    const skip = (page - 1) * limit;
    const filter = {};

    const sortOptions: any = { roleName: 1 };

    if (sort) {
      sortOptions[sort] = sortBy === 'asc' ? -1 : 1;
    }

    if (search) {
      filter['roleName'] = { $regex: search, $options: 'i' };
    }

    const rolesQuery = this.roleModel
      .find(filter)
      .sort(sortOptions)
      .skip(skip)
      .limit(limit);

    const rolesPromise = rolesQuery.exec();
    const totalCountPromise = this.roleModel.countDocuments(filter).exec();

    const [result, totalCount] = await Promise.all([
      rolesPromise,
      totalCountPromise,
    ]);

    const data = result.map((roles: any) => {
      const formattedCreatedAt = formatDate(roles.createdAt);
      const formattedUpdatedAt = formatDate(roles.updatedAt);
      return {
        ...roles.toObject(),
        createdAt: formattedCreatedAt,
        updatedAt: formattedUpdatedAt,
      };
    });

    return { data, totalCount };
  }

  async getRoleById(id: string): Promise<any> {
    const role: any = await this.roleModel.findById(id).lean();
    if (!role) {
      throw new HttpException('Role not found', HttpStatus.OK);
    }
    return role;
  }

  async updateRoleById(
    id: string,
    updateRoleDto: any,
    req: any,
  ): Promise<RoleDocument> {
    const role: any = await this.roleModel.findById(id).exec();

    if (!role) {
      throw new HttpException('Role not found', HttpStatus.OK);
    }

    Object.assign(role, updateRoleDto);
    role.lastmodifiedby = req.user._id;

    if (updateRoleDto.permissions && Array.isArray(updateRoleDto.permissions)) {
      try {
        const roleObjectId = new Types.ObjectId(id);

       
        const permissionsWithIds = updateRoleDto.permissions.map(permission => {
          const newPermission = {
            ...permission,
            _id: permission._id || new Types.ObjectId() 
          };

         
          if (permission.moduleActivities && Array.isArray(permission.moduleActivities)) {
            newPermission.moduleActivities = permission.moduleActivities.map(activity => ({
              ...activity,
              _id: activity._id || new Types.ObjectId() 
            }));
          }

          return newPermission;
        });

        const [updatedRole, updateResult] = await Promise.all([
          role.save(),
          this.User.updateMany(
            {
              'overview.role': roleObjectId
            },
            {
              $set: {
                permissions: permissionsWithIds,
                lastmodifiedby: req.user._id
              }
            }
          )
        ]);

        // console.log(` Role updated: ${role.roleName}`);
        // console.log(` Updated ${updateResult.modifiedCount} users with new permissions`);
        // console.log(` Matched ${updateResult.matchedCount} users`);

        return updatedRole;

      } catch (error) {
        console.error(' Error updating role or user permissions:', error);
        throw new HttpException(
          'Failed to update role and user permissions',
          HttpStatus.INTERNAL_SERVER_ERROR
        );
      }
    } else {
      const updatedRole = await role.save();
      // console.log(` Role updated: ${role.roleName} (no permission changes)`);
      return updatedRole;
    }
  }

  async deleteRoleById(id: string): Promise<any> {
    const role: any = await this.roleModel.findById(id);

    if (!role) {
      throw new HttpException('role not found', HttpStatus.OK);
    }

    await this.roleModel.findByIdAndDelete(id);
    return;
  }
}

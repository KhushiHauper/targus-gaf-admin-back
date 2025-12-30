import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Lead, LeadDocument } from 'src/lead/lead.schema';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { User, UserDocument } from 'src/authentication/user.schema';
import { Model } from 'mongoose';
import { MailService } from 'src/services/mail.service';
import * as mongoose from 'mongoose';

@Injectable()
export class LeadService {
  constructor(
    @InjectModel(Lead.name)
    private leadModel: Model<LeadDocument>,
    @InjectModel(User.name) private User: Model<UserDocument>,
    private readonly mailService: MailService,
  ) {}

  async create(contactUsDto: any) {
    try {
      const usersData = await this.User.find({
        'overview.region': { $in: [contactUsDto.region] },
        deletedAt: null,
      }).populate('overview.role');

      const regionAdmin = usersData.find(
        (user: any) => user.overview.role.roleName === 'regional admin',
      );

      const regionalAdminEmail = regionAdmin.overview.email;
      const message = `${contactUsDto.message} from ${contactUsDto.fullName}`;

      await this.mailService.sendEmailForContactQuery(
        regionalAdminEmail,
        message,
      );

      await this.leadModel.create(contactUsDto);
      return;
    } catch (error) {}
  }

  async getLeads(
    page: number,
    limit: number,
    sort: string,
    search: string,
    sortBy: string,
    regionId: any,
  ): Promise<any> {
    try {

      const skip = (page - 1) * limit;
      const filter: any = {};


      const sortOptions: any = { createdAt: -1 };

      // Fixed: Correct asc/desc logic
      if (sort && sortBy) {

        sortOptions[sort] = sortBy === 'asc' ? 1 : -1;

        // If custom sort is provided, remove default createdAt sort
        if (sort !== 'createdAt') {
          delete sortOptions.createdAt;
        }
      }


      if (search && search.trim() !== '') {
        filter['$or'] = [
          { fullName: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } },
          { phone: { $regex: search, $options: 'i' } },
          { address: { $regex: search, $options: 'i' } },
          { country: { $regex: search, $options: 'i' } },
        ];
      }

       if (regionId && Array.isArray(regionId) && regionId.length > 0) {
        const regionObjectIds = regionId.map(id => new mongoose.Types.ObjectId(id));
        
        filter['region'] = { $in: regionObjectIds };
        // console.log('Region filter applied with $in operator for', regionObjectIds.length, 'regions');
      }
      const leadsQuery = this.leadModel
        .find(filter)
        .sort(sortOptions)
        .skip(skip)
        .limit(limit)
        .select('-__v')
        .lean();

      const leadsPromise = leadsQuery.exec();
      const totalCountPromise = this.leadModel.countDocuments(filter).exec();

      const [data, totalCount] = await Promise.all([
        leadsPromise,
        totalCountPromise,
      ]);
      return {
        data,
        totalCount,
        page,
        limit,
        totalPages: Math.ceil(totalCount / limit),
        hasNextPage: page < Math.ceil(totalCount / limit),
        hasPreviousPage: page > 1,
      };
    } catch (error) {
      console.error('Error in getLeads service:', error);
      throw error;
    }
  }

  async getLeadsById(id: string): Promise<any> {
    const lead = await this.leadModel.findById(id).lean();
    if (!lead) {
      throw new HttpException('lead not found', HttpStatus.OK);
    }

    return lead;
  }

  async deleteLead(id: string): Promise<any> {
    const lead = await this.leadModel.findById(id);

    if (!lead) {
      throw new HttpException('lead not found', HttpStatus.OK);
    }

    await this.leadModel.findByIdAndDelete(id);
    return;
  }
}

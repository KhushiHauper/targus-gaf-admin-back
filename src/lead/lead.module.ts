import { Module } from '@nestjs/common';
import { LeadService } from './lead.service';
import { LeadController } from './lead.controller';
import { Lead, LeadSchema } from 'src/lead/lead.schema';
import { MongooseModule } from '@nestjs/mongoose';
import { User, UserSchema } from 'src/authentication/user.schema';
import { MailService } from 'src/services/mail.service';
import { ConfigService } from '@nestjs/config';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Lead.name, schema: LeadSchema },
      { name: User.name, schema: UserSchema },
    ]),
  ],
  providers: [LeadService, MailService, ConfigService],
  controllers: [LeadController],
})
export class LeadModule {}

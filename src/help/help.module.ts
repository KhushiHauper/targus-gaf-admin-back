import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HelpService } from './help.service';
import { HelpController } from './help.controller';
import { HelpSchema } from '../help/help.schema';

@Module({
  imports: [MongooseModule.forFeature([{ name: 'Help', schema: HelpSchema }])],
  providers: [HelpService],
  controllers: [HelpController],
})
export class HelpModule {}

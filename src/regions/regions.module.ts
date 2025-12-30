import { Module } from '@nestjs/common';
import { RegionsService } from './regions.service';
import { RegionsController } from './regions.controller';
import { Region, RegionSchema } from './regions.schema';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Translation,
  TranslationSchema,
} from 'src/translations/translations.schema';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Region.name, schema: RegionSchema }]),
    MongooseModule.forFeature([
      { name: Translation.name, schema: TranslationSchema },
    ]),
  ],
  providers: [RegionsService],
  controllers: [RegionsController],
})
export class RegionsModule {}

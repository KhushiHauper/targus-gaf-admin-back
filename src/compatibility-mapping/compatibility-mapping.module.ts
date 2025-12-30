import { Module } from '@nestjs/common';
import { CompatibilityMappingService } from './compatibility-mapping.service';
import { CompatibilityMappingController } from './compatibility-mapping.controller';
import {
  CompatibilityMapping,
  CompatibilityMappingSchema,
} from './compatibility-mapping.schema';
import { MongooseModule } from '@nestjs/mongoose';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: CompatibilityMapping.name, schema: CompatibilityMappingSchema },
    ]),
  ],
  providers: [CompatibilityMappingService],
  controllers: [CompatibilityMappingController],
})
export class CompatibilityMappingModule {}

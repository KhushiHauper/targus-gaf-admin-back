import { Module } from '@nestjs/common';
import { MappingService } from './mapping.service';
import { MappingController } from './mapping.controller';
import { Mapping, MappingSchema } from './mapping.schema';
import { MongooseModule } from '@nestjs/mongoose';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Mapping.name, schema: MappingSchema }]),
  ],
  providers: [MappingService],
  controllers: [MappingController],
})
export class MappingModule {}

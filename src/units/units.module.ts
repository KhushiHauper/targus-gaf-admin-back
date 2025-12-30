import { Module } from '@nestjs/common';
import { UnitsService } from './units.service';
import { UnitsController } from './units.controller';
import { MongooseModule } from '@nestjs/mongoose';
import { Unit, UnitSchema } from './units.schema';
import { Attribute, AttributeSchema } from 'src/attributes/attributes.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Unit.name, schema: UnitSchema },
      { name: Attribute.name, schema: AttributeSchema },
    ]),
  ],
  providers: [UnitsService],
  controllers: [UnitsController],
})
export class UnitsModule {}

import { Module, forwardRef } from '@nestjs/common';
import { TranslationsService } from './translations.service';
import { MongooseModule } from '@nestjs/mongoose';
import { Translation, TranslationSchema } from './translations.schema';
import { TranslationController } from './translations.controller';
import { LangueageModule } from 'src/language/language.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Translation.name, schema: TranslationSchema }
    ]),
    forwardRef(() => LangueageModule)
  ],
  providers: [TranslationsService],
  controllers: [TranslationController],
})
export class TranslationsModule {}

import { Module } from '@nestjs/common';
import { QuizService } from './quiz.service';
import { QuizController } from './quiz.controller';
import { Quiz, QuizSchema } from 'src/quiz/quiz.schema';
import { MongooseModule } from '@nestjs/mongoose';
import { Language, LanguageSchema } from 'src/language/language.schema';

// @Module({
//   providers: [QuizService],
// })
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Quiz.name, schema: QuizSchema },
      { name: Language.name, schema: LanguageSchema },
    ]),
  ],
  providers: [QuizService],
  controllers: [QuizController],
})
export class QuizModule {}

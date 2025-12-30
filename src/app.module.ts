/* eslint-disable @typescript-eslint/no-unused-vars */
import * as os from 'os';
process.env.TMPDIR = os.tmpdir();
import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { AuthenticationModule } from './authentication/authentication.module';
import { MongooseModule } from '@nestjs/mongoose';
import { User, UserSchema } from './authentication/user.schema';
import { LangueageModule } from './language/language.module';
import { TranslationsModule } from './translations/translations.module';
import { PermissionsModule } from './permissions/permissions.module';
import { RegionsModule } from './regions/regions.module';
import { UnitsModule } from './units/units.module';
import { AttributesModule } from './attributes/attributes.module';
import { SubcategoriesModule } from './subcategories/subcategories.module';
import { AccessoryModule } from './accessory/accessory.module';
import { CategoriesModule } from './categories/categories.module';
import { ProductsModule } from './products/products.module';
import { MappingModule } from './mapping/mapping.module';
import { RolesModule } from './roles/roles.module';
import { QuizModule } from './quiz/quiz.module';
// import { PuppeteerMiddleware } from 'src/stategy/puppeteer.middleware';
import { RetailersModule } from './retailers/retailers.module';
import { PagesModule } from './pages/pages.module';
import { LeadModule } from './lead/lead.module';
import { CompatibilityMappingModule } from './compatibility-mapping/compatibility-mapping.module';
// eslint-disable-next-line @typescript-eslint/no-var-requires
require('dotenv').config();
import { ScheduleModule } from '@nestjs/schedule';
import { HelpModule } from './help/help.module';
import { ProductcronjobModule } from './productcronjob/productcronjob.module';
import { MasterModule } from './master/master.module';
import { IcecatModule } from './icecate_update_data/icecat.module';
import { CompatibleModule } from './compatible/compatible.module';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.DB, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    }),
    MongooseModule.forFeature([{ name: User.name, schema: UserSchema }]),
    ScheduleModule.forRoot(),
    AuthenticationModule,
    LangueageModule,
    TranslationsModule,
    PermissionsModule,
    RegionsModule,
    UnitsModule,
    AttributesModule,
    SubcategoriesModule,
    AccessoryModule,
    CategoriesModule,
    ProductsModule,
    MappingModule,
    RolesModule,
    QuizModule,
    RetailersModule,
    PagesModule,
    LeadModule,
    CompatibilityMappingModule,
    HelpModule,
    ProductcronjobModule,
    MasterModule,
    IcecatModule,
    CompatibleModule,
  ],
})
export class AppModule {
  // configure(consumer: MiddlewareConsumer) {
  //   // Register the PuppeteerMiddleware globally for all routes
  //   consumer.apply(PuppeteerMiddleware).forRoutes('*');
  // }
}

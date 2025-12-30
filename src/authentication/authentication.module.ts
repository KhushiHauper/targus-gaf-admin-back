import { Module } from '@nestjs/common';
import { AuthenticationController } from './authentication.controller';
import { AuthenticationService } from './authentication.service';
import { User, UserSchema } from './user.schema';
import { MongooseModule } from '@nestjs/mongoose';
import { JwtModule } from '@nestjs/jwt';
import { JwtStrategy } from 'src/stategy/jwt.strategy';
import { PassportModule } from '@nestjs/passport';
import { MailService } from 'src/services/mail.service';
import { ConfigService } from '@nestjs/config';
import { Role, RoleSchema } from 'src/roles/roles.schema';
require('dotenv').config();

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Role.name, schema: RoleSchema },
    ]),
    JwtModule.register({
      secret: process.env.JWT_secret,
      signOptions: { expiresIn: '1d' },
    }),
  ],
  controllers: [AuthenticationController],
  providers: [
    User,
    AuthenticationService,
    JwtStrategy,
    MailService,
    ConfigService,
  ],
  exports: [User, MongooseModule],
})
export class AuthenticationModule {}

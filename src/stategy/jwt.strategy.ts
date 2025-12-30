import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { User } from '../authentication/user.schema';
import { AuthenticationService } from 'src/authentication/authentication.service';
// eslint-disable-next-line @typescript-eslint/no-var-requires
require('dotenv').config();

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private autheticationService: AuthenticationService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_secret,
    });
  }

  async validate(payload: any): Promise<User> {
    try {
      const user: any = await this.autheticationService.findOne(payload.sub);
      if (!user) {
        throw new HttpException('User not found', HttpStatus.OK);
      }
      return user;
    } catch (error) {
      throw new HttpException('JWT validation error', HttpStatus.OK);
    }
  }
}

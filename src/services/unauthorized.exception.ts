import { Catch, ExceptionFilter } from '@nestjs/common';

@Catch()
export class CustomUnauthorizedFilter implements ExceptionFilter {
  catch(exception: any, host: any): void {
    let message: any;
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();

    if (exception.message == 'Unauthorized') {
      message = 'Token is invalid';
    } else if (exception.message == 'Bad Request Exception') {
      message = exception.response.message;
    } else if (exception.code === 11000) {
      message = 'Duplicate found';
    } else {
      message = exception.message;
    }

    response.status(200).json({
      status: false,
      message: message,
      data: null,
      error: {
        message: message,
      },
    });
  }
}

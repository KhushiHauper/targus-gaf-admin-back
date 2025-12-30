/* eslint-disable @typescript-eslint/no-var-requires */
import * as os from 'os';
process.env.TMPDIR = os.tmpdir();

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { CustomUnauthorizedFilter } from './services/unauthorized.exception';
require('dotenv').config();
import * as express from 'express';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(express.json({ limit: '10mb' })); // Increase the limit as needed
  app.use(express.urlencoded({ extended: true }));

  // Enable validation globally for all endpoints
  app.useGlobalPipes(new ValidationPipe({ transform: true }));

  app.useGlobalFilters(new CustomUnauthorizedFilter() as any);

  // Serve static files from the 'uploads' folder
  app.use('/uploads', express.static('uploads'));
  app.use('/pdfs', express.static('pdfs'));
  app.use('/retailersFile', express.static('retailersFile'));

  app.listen(process.env.PORT || 3000, () => {
    console.log(`App running on port ${process.env.PORT}`);
  });

  app.enableCors({
    origin:  "*",
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
}
bootstrap();

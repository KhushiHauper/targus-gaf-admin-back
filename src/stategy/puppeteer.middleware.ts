// import { Injectable, NestMiddleware } from '@nestjs/common';
// import * as puppeteer from 'puppeteer';

// @Injectable()
// export class PuppeteerMiddleware implements NestMiddleware {
//   private browser: puppeteer.Browser;

//   async use(req: any, res: any, next: () => void) {
//     if (!this.browser) {
//       this.browser = await puppeteer.launch({
//         userDataDir: './puppeteer_data',
//         headless: true,
//       });
//     }

//     // Make the browser instance available on the request object for the routes to use
//     req.browser = this.browser;

//     next();
//   }
// }

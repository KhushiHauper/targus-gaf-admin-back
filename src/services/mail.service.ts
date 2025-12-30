import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailClient } from '@azure/communication-email';

@Injectable()
export class MailService {
  private emailClient: EmailClient;

  constructor(private readonly configService: ConfigService) {
    const endpoint = this.configService.get<string>('AZURE_EMAIL_ENDPOINT');
    const accessKey = this.configService.get<string>('AZURE_EMAIL_ACCESS_KEY');
    const connectionString = `endpoint=${endpoint};accesskey=${accessKey}`;
    this.emailClient = new EmailClient(connectionString);
  }

  async sendPasswordResetEmail(
    email: string,
    resetPasswordUrl: string,
    userName: string,
  ): Promise<void> {
    try {
      const senderAddress = this.configService.get<string>('EMAIL_USERNAME');
      const emailMessage = {
        senderAddress,
        content: {
          subject: 'Reset Password Notification',
          //plainText: "Hello world via email.",
          html: `<html lang="en">

<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Targus Email</title>
    <style>
        table {
            box-shadow: 0px 0px 15px rgba(0, 0, 0, 0.2);
            padding: 20px;
            border-radius: 10px;
        }

        p {
            margin-top: 10px;
            margin-bottom: 10px;
        }

        a {
            padding: 10px 20px 10px 20px;
            border: none;
            background: #00b5e2;
            color: #000;
            border-radius: 5px;
            margin-bottom: 15px;
            cursor: pointer;
            display: inline-block;
            text-decoration: none;
        }

        .logo-section {
            background-color: #000;
            /* or use border, box-shadow, etc. */
            padding: 10px;
            border-radius: 5px;
            display: inline-block;
        }

        .logo-section img {
            display: block;
            margin: auto;
        }
    </style>
</head>

<body>
    <table>
        <tbody>
            <tr>
                <td>
                    <div class="logo-section">
                        <img src="https://beta-gaf-admin-front.inpixelinc.com/media/logos/targus-logo.png" alt="targus logo" />
                    </div>
                </td>
            </tr>
            <tr>
                <td>
                    <p>Hi ${userName},</p>
                </td>
                  </tr>
                  <tr>
                    <td><p>We've received your request to reset your password.</p></td>
                  </tr>
                  <tr>
                    <td>
                      <p>
                        If you didn't make the request, just ignore this message,
                        Otherwise, you can reset your password.
                      </p>
                    </td>
                  </tr>
                  <tr>
                    <td> 
                      <a href=${resetPasswordUrl} style="padding: 10px 20px; border: none; background: #00b5e2; color: #fff; border-radius: 5px; margin-bottom: 15px; cursor: pointer; display: inline-block; text-decoration: none; font-weight: bold;">Reset your password</a>
                    </td>
                  </tr>
                  <tr>
                    <td>Thanks,</td>
                  </tr>
                  <tr>
                    <td>Targus Team</td>
                  </tr>
                </tbody>
              </table>
            </body>
          </html>`,
        },
        recipients: {
          to: [{ address: email }],
        },
      };

      const poller = await this.emailClient.beginSend(emailMessage);
      await poller.pollUntilDone();

      return;
    } catch (error) {
      console.log('error', error);
    }
  }

  async sendPasswordforUser(
    email: string,
    firstName,
    resetPasswordUrl: string,
  ): Promise<void> {
    try {
      const senderAddress = this.configService.get<string>('EMAIL_USERNAME');

      const emailMessage = {
        senderAddress,
        content: {
          subject: 'Password Set',
          //plainText: "Hello world via email.",
          html: `<html lang="en">

<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Targus Email</title>
    <style>
        table {
            box-shadow: 0px 0px 15px rgba(0, 0, 0, 0.2);
            padding: 20px;
            border-radius: 10px;
        }

        p {
            margin-top: 10px;
            margin-bottom: 10px;
        }

        a {
            padding: 10px 20px 10px 20px;
            border: none;
            background: #00b5e2;
            color: #000;
            border-radius: 5px;
            margin-bottom: 15px;
            cursor: pointer;
            display: inline-block;
            text-decoration: none;
        }

        .logo-section {
            background-color: #000;
            /* or use border, box-shadow, etc. */
            padding: 10px;
            border-radius: 5px;
            display: inline-block;
        }

        .logo-section img {
            display: block;
            margin: auto;
        }
    </style>
</head>

<body>
    <table>
        <tbody>
            <tr>
                <td>
                    <div class="logo-section">
                        <img src="https://beta-gaf-admin-front.inpixelinc.com/media/logos/targus-logo.png" alt="targus logo" />
                    </div>
                </td>
            </tr>
            <tr>
                <td>
                    <p>Hi ${firstName},</p>
                </td>
            </tr>
            <tr>
                <td>
                    <p>We've created your account.</p>
                </td>
            </tr>
            <tr>
                <td>
                    <p>
                        If you didn't make the request, just ignore this message, Otherwise, you can set your password.
                    </p>
                </td>
            </tr>
            <tr>
                <td>
                        <a href="${resetPasswordUrl}" style="padding: 10px 20px; border: none; background: #00b5e2; color: #fff; border-radius: 5px; margin-bottom: 15px; cursor: pointer; display: inline-block; text-decoration: none; font-weight: bold;">
    Set your password
</a>
                </td>
            </tr>
            <tr>
                <td>Thanks,</td>
            </tr>
            <tr>
                <td>Targus Team</td>
            </tr>
        </tbody>
    </table>
</body>

</html>`,
        },
        recipients: {
          to: [{ address: email }],
        },
      };

      const poller = await this.emailClient.beginSend(emailMessage);
      await poller.pollUntilDone();

      return;
    } catch (error) {
      console.log('error', error);
    }
  }

  async sendEmailForContactQuery(
    email: string,
    message: string,
  ): Promise<void> {
    try {
      const senderAddress = this.configService.get<string>('EMAIL_USERNAME');

      const emailMessage = {
        senderAddress,
        content: {
          subject: 'Contact Us from user front',
          plainText: message,
        },
        recipients: {
          to: [{ address: email }],
        },
      };

      const poller = await this.emailClient.beginSend(emailMessage);
      await poller.pollUntilDone();
      return;
    } catch (error) {
      console.log('error', error);
    }
  }

  async sendEmailFor2FA(email: string, message: string): Promise<void> {
    try {
      const senderAddress = this.configService.get<string>('EMAIL_USERNAME');

      const emailMessage = {
        senderAddress,
        content: {
          subject: 'Two-Factor Authentication',
          plainText: `Your Two-Factor Authentication (2FA) code : ${message}`,
        },
        recipients: {
          to: [{ address: email }],
        },
      };

      const poller = await this.emailClient.beginSend(emailMessage);
      await poller.pollUntilDone();

      return;
    } catch (error) {
      console.log('error', error);
    }
  }
}

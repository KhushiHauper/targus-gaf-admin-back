import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { Model } from 'mongoose';
import { EmailClient } from '@azure/communication-email';

@Injectable()
export class EmailService {
  private emailClient: EmailClient;

  constructor(
    @InjectModel('Product') private productModel: Model<any>,
    @InjectModel('Region') private regionModel: Model<any>,
    @InjectModel('Master') private masterModel: Model<any>,
    private readonly configService: ConfigService,
  ) {
    // Azure Email Client setup
    const endpoint = this.configService.get<string>('AZURE_EMAIL_ENDPOINT');
    const accessKey = this.configService.get<string>('AZURE_EMAIL_ACCESS_KEY');
    const connectionString = `endpoint=${endpoint};accesskey=${accessKey}`;
    this.emailClient = new EmailClient(connectionString);
  }

  async sendProductUpdateNotification(
    productId: string,
    productName: string,
    masterIds: string[]
  ): Promise<boolean> {
    try {

      const product = await this.productModel.findById(productId).exec();
      if (!product) {
        console.error(`Product with ID ${productId} not found`);
        return false;
      }
      const masterProducts = await this.masterModel
        .find({ _id: { $in: masterIds } })
        .exec();
      const emailRecipients: string[] = [];

      if (product.regions && product.regions.length > 0) {

        const regions = await this.regionModel
          .find({ _id: { $in: product.regions } })
          .exec();
        // Extract emails from regionalContacts
        regions.forEach(region => {

          if (region.regionalContacts && region.regionalContacts.length > 0) {
            region.regionalContacts.forEach(contact => {
              if (contact.name && contact.name.includes('@') && contact.name.trim()) {
                emailRecipients.push(contact.name.trim());
              } else if (contact.email && contact.email.trim()) {
                emailRecipients.push(contact.email.trim());
              }
            });
          } else {
            console.log(`No regional contacts found for region: ${region.regionName}`);
          }
        });
      }

      // Remove duplicates
      const uniqueEmails = [...new Set(emailRecipients)];

      if (uniqueEmails.length === 0) {
        return false;
      }
      // Prepare Azure email recipients
      const emailArr = uniqueEmails.map(email => ({ address: email }));
      const senderAddress = this.configService.get<string>('EMAIL_USERNAME');

      // Create master products HTML section with improved styling
      const masterProductsHtml = masterProducts.map(master => `
        <tr>
          <td>
            <div style="  background: #e8f4fd; border: 1px solid #e9ecef; padding: 15px; border-radius: 8px; margin: 10px 0;  border-left: 4px solid #00b5e2;">
               <h3>🔗 Affected Master Products</h3>
              <p>The child model of this master model has been updated:</p>
            <p style="margin: 5px 0;"><strong>Master ID:</strong> ${master._id}</p>
              <p style="margin: 5px 0;"><strong>Keyword:</strong> ${master.keyword || 'N/A'}</p>
              <p style="margin: 5px 0;"><strong>Display Name:</strong> ${master.masterModel?.displayName || 'N/A'}</p>
            </div>
          </td>
        </tr>
      `).join('');

      // Create email message with improved HTML template matching MailService style
      const emailMessage = {
        senderAddress,
        content: {
          subject: '🔔 Product Update Alert - ' + productName,
          html: `<html lang="en">

<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Targus Email - Product Update</title>
    <style>
        table {
            box-shadow: 0px 0px 15px rgba(0, 0, 0, 0.2);
            padding: 20px;
            border-radius: 10px;
            font-family: Arial, sans-serif;
            max-width: 600px;
        
        }

        p {
            margin-top: 10px;
            margin-bottom: 10px;
            color: #333;
        }

        .logo-section {
            background-color: #000;
            padding: 10px;
            border-radius: 5px;
            display: inline-block;
        }

        .logo-section img {
            display: block;
            margin: auto;
        }

        .header {
            background: #e8f4fd;
            padding: 20px;
            border-radius: 8px;
            margin: 20px 0;
            border-left: 4px solid #00b5e2;
        }

        .content-section {
            background: #e8f4fd;
            padding: 20px;
            border-radius: 8px;
            margin: 20px 0;
            border-left: 4px solid #00b5e2;
        }

        .footer {
            text-align: center;
            color: #666;
            font-size: 12px;
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px solid #eee;
        }

        h2 {
            color: #333;
            margin: 0 0 10px 0;
        }

        h3 {
            color: #333;
            margin: 0 0 15px 0;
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
                    <div style=" background: #e8f4fd; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid  #00b5e2;">
                         <h2>🔔 Product Update Alert</h2>
                        <p>This is an automated notification regarding a product update in your region.</p>
                    <h3>📦 Product Information</h3>
                        <p><strong>Product ID:</strong> ${productId}</p>
                        <p><strong>Product Name:</strong> ${productName}</p>
                        <p><strong>Updated At:</strong> ${new Date().toLocaleString()}</p>
                    </div>
                </td>
            </tr>
            ${masterProductsHtml}
            
            <tr>
                <td>
                    <p>Please review these changes and take any necessary actions in your region.</p>
                </td>
            </tr>
            <tr>
                <td>
                    <p>Thanks,</p>
                </td>
            </tr>
            <tr>
                <td>
                    <p><strong>Targus Product Management Team</strong></p>
                </td>
            </tr>
            <tr>
                <td>
                    <div class="footer">
                        🤖 Automated notification from Product Management System
                    </div>
                </td>
            </tr>
        </tbody>
    </table>
</body>

</html>`
        },
        recipients: {
          to: emailArr
        },
      };

      const poller = await this.emailClient.beginSend(emailMessage);
      const result = await poller.pollUntilDone();

      if (result.status === 'Succeeded') {
        return true;
      } else {
        return false;
      }

    } catch (error) {
      console.error(' Email service failed:', error);
      return false;
    }
  }
}
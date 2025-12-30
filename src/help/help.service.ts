import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { IHelp } from './help.schema';
import * as fs from 'fs';
import * as path from 'path';
import { BlobServiceClient, BlockBlobClient } from '@azure/storage-blob';

@Injectable()
export class HelpService {
  azureConnection = process.env.CONNECTION_STRING;
  containerName = process.env.CONTAINER_NAME;
  constructor(@InjectModel('Help') private readonly helpModel: Model<IHelp>) {}

  getBlobClient(imageName: string): BlockBlobClient {
    const blobClientService = BlobServiceClient.fromConnectionString(
      this.azureConnection,
    );
    const containerClient = blobClientService.getContainerClient(
      this.containerName,
    );
    const blobClient = containerClient.getBlockBlobClient(imageName);
    return blobClient;
  }

  generateRandomString(length) {
    const characters =
      'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += characters.charAt(
        Math.floor(Math.random() * characters.length),
      );
    }
    return result;
  }

  getBlobNameFromUrl(blobUrl: string) {
    const urlParts = blobUrl.split('/')[4];
    return urlParts;
  }

  async create(helpDto: any): Promise<IHelp> {
    try {
      const createdHelp = new this.helpModel(helpDto);
      return await createdHelp.save();
    } catch (error) {
      throw error;
    }
  }

  async uploadDoc(files: any) {
    const uploadPromises: any[] = [];

    for (const myfile of files) {
      const bufferData = fs.readFileSync(myfile.path);
      const originalName = myfile.originalname.replace(/\s/g, '');
      const ext = path.extname(originalName);
      const baseName = path.basename(originalName, ext);

      // Generate a 4-character random string
      const randomString = this.generateRandomString(4);

      // Create a new filename with the random string appended
      const newFileName = `${baseName}_${randomString}${ext}`;

      const blobClient = this.getBlobClient(newFileName);
      // Upload file to Azure Blob Storage

      // Upload file to Azure Blob Storage
      const uploadPromise = blobClient
        .uploadData(bufferData)
        .then(() => {
          // Delete file from local uploads folder after successful upload
          return fs.unlinkSync(myfile.path);
        })
        .then(() => ({ type: 'upload', link: blobClient.url }));

      uploadPromises.push(uploadPromise);
    }

    const uploadedUrls = await Promise.all(uploadPromises);

    return uploadedUrls;
  }

  async deleteDoc(imageId: string, id: string) {
    const blobName = this.getBlobNameFromUrl(imageId);
    const blockBlobClient = this.getBlobClient(blobName);
    try {
      if (id !== undefined) {
        await this.helpModel.findOneAndUpdate(
          { _id: id },
          {
            $pull: {
              'faqs.$[].relevantImages': { link: imageId },
              'faqs.$[].relevantDocs': { link: imageId },
            },
          },
          { new: true }, // Return the updated document
        );
      }
      await blockBlobClient.delete();
    } catch (error) {
      console.error(`Error deleting blob "${blobName}": ${error.message}`);
      throw error;
    }
  }

  async getHelps(
    page: number,
    limit: number,
    sort: string,
    search: string,
    sortBy: string,
  ): Promise<any> {
    const skip = (page - 1) * limit;
    const filter = {};

    const sortOptions: any = {};

    if (sort) {
      sortOptions[sort] = sortBy === 'asc' ? 1 : -1;
    }

    if (search) {
      filter['moduleName'] = { $regex: search, $options: 'i' };
    }

    const helpsQuery = this.helpModel
      .find(filter)
      .sort(sortOptions)
      .skip(skip)
      .limit(limit);

    const helpsPromise = helpsQuery.exec();
    const totalCountPromise = this.helpModel.countDocuments(filter).exec();

    const [data, totalCount] = await Promise.all([
      helpsPromise,
      totalCountPromise,
    ]);

    return { data, totalCount };
  }

  async getHelpById(id: string): Promise<any> {
    const help = await this.helpModel.findById(id).lean();
    if (!help) {
      throw new HttpException('Help not found', HttpStatus.OK);
    }

    return help;
  }

  async deleteHelp(id: string): Promise<any> {
    const help = await this.helpModel.findById(id);

    if (!help) {
      throw new HttpException('Help not found', HttpStatus.OK);
    }

    await this.helpModel.findByIdAndDelete(id);
    return;
  }

  async updateHelpById(id: string, updateRoleDto: any): Promise<any> {
    const help: any = await this.helpModel.findById(id).exec();

    if (!help) {
      throw new HttpException('Help not found', HttpStatus.OK);
    }

    Object.assign(help, updateRoleDto);
    return await help.save();
  }
}

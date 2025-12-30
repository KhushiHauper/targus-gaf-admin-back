import { Schema, Document } from 'mongoose';

export interface IRelevantMedia {
  type: string;
  link: string;
}

export interface IFaq {
  question: string;
  answer: string;
  relevantImages: IRelevantMedia[];
  relevantVideos: IRelevantMedia[];
  relevantDocs: IRelevantMedia[];
  timestamps: Date;
}

export interface IHelp extends Document {
  modulename: string;
  descriptions: string;
  faqs: IFaq[];
}

export const HelpSchema = new Schema(
  {
    moduleName: { type: String, required: true },
    descriptions: { type: String, required: true },
    faqs: [
      {
        question: { type: String, required: true },
        answer: { type: String, required: true },
        relevantImages: [
          {
            type: { type: String, required: true },
            link: { type: String, required: true },
          },
        ],
        relevantVideos: [
          {
            type: { type: String, required: true },
            link: { type: String, required: true },
          },
        ],
        relevantDocs: [
          {
            type: { type: String, required: true },
            link: { type: String, required: true },
          },
        ],
      },
    ],
  },
  { timestamps: true },
);

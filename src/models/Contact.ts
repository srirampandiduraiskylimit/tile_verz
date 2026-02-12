import { Schema, model, Document } from "mongoose";

export interface IContact extends Document {
  firstName?: string;
  lastName?: string;
  email: string;
  message: string;
}

const ContactSchema = new Schema<IContact>(
  {
    firstName: { type: String },
    lastName: { type: String },
    email: { type: String, required: true },
    message: { type: String, required: true },
  },
  { timestamps: true }
);

export default model<IContact>("Contact", ContactSchema);

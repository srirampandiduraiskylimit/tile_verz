import { Schema, model, Document } from "mongoose";

export interface IAppSettings extends Document {
  key: string;
  value: string;
}

const AppSettingsSchema = new Schema<IAppSettings>(
  {
    key: { type: String, required: true, unique: true },
    value: { type: String, required: true, default: "" },
  },
  { timestamps: true }
);

export default model<IAppSettings>("AppSettings", AppSettingsSchema);

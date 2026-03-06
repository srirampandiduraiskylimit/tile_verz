import { Schema, model, Document } from "mongoose";

export interface IRoomAsset extends Document {
  filename: string;
  key: string;
  url: string;
  category: string;
  uploadedByRole?: string;
  createdAt: Date;
  updatedAt: Date;
}

const RoomAssetSchema = new Schema<IRoomAsset>(
  {
    filename: { type: String, required: true, trim: true },
    key: { type: String, required: true, trim: true, unique: true },
    url: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true, lowercase: true, default: "living-room" },
    uploadedByRole: { type: String, trim: true },
  },
  { timestamps: true }
);

RoomAssetSchema.index({ category: 1, createdAt: -1 });

export default model<IRoomAsset>("RoomAsset", RoomAssetSchema);

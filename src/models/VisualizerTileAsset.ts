import { Schema, model, Document } from "mongoose";

export interface IVisualizerTileAsset extends Document {
  name: string;
  key: string;
  url: string;
  category: string;
  surfaceType: "floor" | "wall";
  finish?: string;
  color?: string;
  size: {
    width: number;
    height: number;
    unit: string;
    label?: string;
  };
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const VisualizerTileAssetSchema = new Schema<IVisualizerTileAsset>(
  {
    name: { type: String, required: true, trim: true },
    key: { type: String, required: true, trim: true, unique: true },
    url: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true, lowercase: true, default: "general" },
    surfaceType: { type: String, enum: ["floor", "wall"], default: "floor" },
    finish: { type: String, trim: true },
    color: { type: String, trim: true },
    size: {
      width: { type: Number, required: true, default: 600 },
      height: { type: Number, required: true, default: 600 },
      unit: { type: String, required: true, default: "mm" },
      label: { type: String, trim: true },
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

VisualizerTileAssetSchema.index({ category: 1, surfaceType: 1, "size.width": 1, "size.height": 1 });

export default model<IVisualizerTileAsset>("VisualizerTileAsset", VisualizerTileAssetSchema);

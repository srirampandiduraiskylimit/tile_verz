import { Schema, model, Document } from "mongoose";

export interface IVisualizerTileAsset extends Document {
  name: string;
  key: string;
  url: string;
  category: string;
  surfaceType: "floor" | "wall" | "both";
  finish?: string;
  color?: string;
  /** default = global library visible to all; particular = restricted to assignedUserIds */
  visibilityMode: "default" | "particular";
  /** Which users (admin/user) can see this tile when visibilityMode=particular */
  assignedUserIds: string[];
  size: {
    width: number;
    height: number;
    unit: string;
    label?: string;
  };
  /** null/undefined = global (Super Admin) tile, visible to all; otherwise only visible to that user and deletable by them */
  ownerUserId?: string | null;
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
    surfaceType: { type: String, enum: ["floor", "wall", "both"], default: "floor" },
    finish: { type: String, trim: true },
    color: { type: String, trim: true },
    visibilityMode: { type: String, enum: ["default", "particular"], default: "default", index: true },
    assignedUserIds: { type: [String], default: [], index: true },
    size: {
      width: { type: Number, required: true, default: 600 },
      height: { type: Number, required: true, default: 600 },
      unit: { type: String, required: true, default: "mm" },
      label: { type: String, trim: true },
    },
    ownerUserId: { type: String, required: false, default: null, index: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

VisualizerTileAssetSchema.index({ category: 1, surfaceType: 1, "size.width": 1, "size.height": 1 });
VisualizerTileAssetSchema.index({ visibilityMode: 1, assignedUserIds: 1 });

export default model<IVisualizerTileAsset>("VisualizerTileAsset", VisualizerTileAssetSchema);

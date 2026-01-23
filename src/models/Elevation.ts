import { Schema, model, Document } from "mongoose";

export interface IElevation extends Document {
  name: string;
  images: {
    view2D?: { url: string; key: string };
    view3D?: { url: string; key: string };
    panorama360?: { url: string; key: string };
  };
  wallCount: number;
  scaleReference: {
    pixelsPerMeter: number;
  };
}

const ElevationSchema = new Schema<IElevation>(
  {
    name: { type: String, required: true },

    images: {
      view2D: { url: String, key: String },
      view3D: { url: String, key: String },
      panorama360: { url: String, key: String }
    },

    wallCount: { type: Number, default: 1 },

    scaleReference: {
      pixelsPerMeter: { type: Number, required: true }
    }
  },
  { timestamps: true }
);

export default model<IElevation>("Elevation", ElevationSchema);

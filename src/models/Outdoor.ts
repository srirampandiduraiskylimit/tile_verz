import { Schema, model, Document } from "mongoose";

export interface IOutDoor extends Document {
  name: string;
  images: {
    view2D?: { url: string; key: string };
    view3D?: { url: string; key: string };
    panorama360?: { url: string; key: string };
  };
  surfaces: {
    floor: boolean;
    wall: boolean;
  };
  scaleReference: {
    pixelsPerMeter: number;
  };
}

const OutdoorSchema = new Schema<IOutDoor>(
  {
    name: String,

    images: {
      view2D: { url: String, key: String },
      view3D: { url: String, key: String },
      panorama360: { url: String, key: String }
    },

    surfaces: {
      floor: Boolean,
      wall: Boolean
    },

    scaleReference: {
      pixelsPerMeter: Number
    }
  },
  { timestamps: true }
);

export default model<IOutDoor>("Outdoor", OutdoorSchema);

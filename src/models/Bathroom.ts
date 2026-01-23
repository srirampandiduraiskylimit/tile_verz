import { Schema, model, Document } from "mongoose";

export interface IBathroom extends Document {
  name: string;
  images: {
    view2D?: { url: string; key: string };
    view3D?: { url: string; key: string };
    panorama360?: { url: string; key: string };
  };
  surfaces: {
    floor: boolean;
    wall: boolean;
    showerWall: boolean;
  };
  scaleReference: {
    pixelsPerMeter: number;
  };
}

const BathroomSchema = new Schema<IBathroom>(
  {
    name: String,

    images: {
      view2D: { url: String, key: String },
      view3D: { url: String, key: String },
      panorama360: { url: String, key: String }
    },

    surfaces: {
      floor: Boolean,
      wall: Boolean,
      showerWall: Boolean
    },

    scaleReference: {
      pixelsPerMeter: Number
    }
  },
  { timestamps: true }
);

export default model<IBathroom>("Bathroom", BathroomSchema);

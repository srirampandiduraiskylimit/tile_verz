import { Schema, model, Document } from "mongoose";

export interface IScene extends Document {
  name: string;
  category:
    | "living"
    | "kitchen"
    | "bathroom"
    | "bedroom"
    | "outdoor"
    | "commercial"
    | "elevation"
    | "tabletop"
    | "step_riser";

  images: {
    view2D?: {
      url: string;
      key: string;
    };
    view3D?: {
      url: string;
      key: string;
    };
    panorama360?: {
      url: string;
      key: string;
    };
  };

  scaleReference: {
    pixelsPerMeter: number;
  };
}

const SceneSchema = new Schema<IScene>(
  {
    name: String,

    category: {
      type: String,
      enum: [
        "living", "kitchen", "bathroom",
        "bedroom", "outdoor", "commercial",
        "elevation", "tabletop", "step_riser"
      ]
    },

    images: {
      view2D: {
        url: String,
        key: String
      },
      view3D: {
        url: String,
        key: String
      },
      panorama360: {
        url: String,
        key: String
      }
    },

    scaleReference: {
      pixelsPerMeter: Number
    }
  },
  { timestamps: true }
);

export default model<IScene>("Scene", SceneSchema);

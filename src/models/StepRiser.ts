import { Schema, model, Document } from "mongoose";

export interface IStepRiser extends Document {
  name: string;
  images: {
    view2D?: { url: string; key: string };
    view3D?: { url: string; key: string };
  };
  stepCount: number;
  riserHeightCm: number;
  scaleReference: {
    pixelsPerMeter: number;
  };
}

const StepRiserSchema = new Schema<IStepRiser>(
  {
    name: { type: String, required: true },

    images: {
      view2D: { url: String, key: String },
      view3D: { url: String, key: String }
    },

    stepCount: { type: Number, required: true },
    riserHeightCm: { type: Number, required: true },

    scaleReference: {
      pixelsPerMeter: { type: Number, required: true }
    }
  },
  { timestamps: true }
);

export default model<IStepRiser>("StepRiser", StepRiserSchema);

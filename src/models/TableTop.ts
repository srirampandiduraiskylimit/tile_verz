import { Schema, model, Document } from "mongoose";

export interface ITableTop extends Document {
  name: string;
  images: {
    view2D?: { url: string; key: string };
    view3D?: { url: string; key: string };
  };
  shape: "rectangle" | "circle";
  scaleReference: {
    pixelsPerMeter: number;
  };
}

const TableTopSchema = new Schema<ITableTop>(
  {
    name: { type: String, required: true },

    images: {
      view2D: { url: String, key: String },
      view3D: { url: String, key: String }
    },

    shape: { type: String, enum: ["rectangle", "circle"], required: true },

    scaleReference: {
      pixelsPerMeter: { type: Number, required: true }
    }
  },
  { timestamps: true }
);

export default model<ITableTop>("TableTop", TableTopSchema);

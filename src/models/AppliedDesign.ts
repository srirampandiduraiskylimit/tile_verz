import { Schema, model, Types, Document } from "mongoose";

export interface IAppliedDesign extends Document {
  tile: Types.ObjectId;
  scene: Types.ObjectId;
  roomType:
    | "living"
    | "kitchen"
    | "bathroom"
    | "bedroom"
    | "outdoor"
    | "commercial"
    | "elevation"
    | "tabletop"
    | "step_riser";
  roomId: Types.ObjectId;
  groutSize: number;
  groutColor: string;
  resultImage: {
    url: string;
    key: string;
  };
  outputs: {
    sd?: { url: string; key: string; format: string };
    hd?: { url: string; key: string; format: string };
    pdf?: { url: string; key: string; format: string };
  };
  createdBy: Types.ObjectId;
}

const AppliedDesignSchema = new Schema<IAppliedDesign>(
  {
    tile: { type: Schema.Types.ObjectId, ref: "Tile" },
    scene: { type: Schema.Types.ObjectId, ref: "Scene" },
    roomType: {
      type: String,
      enum: [
        "living", "kitchen", "bathroom",
        "bedroom", "outdoor", "commercial",
        "elevation", "tabletop", "step_riser"
      ]
    },

    roomId: { type: Schema.Types.ObjectId },

    groutSize: Number,
    groutColor: String,

    resultImage: {
      url: String,
      key: String
    },
  outputs: {
    sd: { url: String, key: String, format: String },
    hd: { url: String, key: String, format: String },
    pdf: { url: String, key: String, format: String }
  },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true }
);

export default model<IAppliedDesign>("AppliedDesign", AppliedDesignSchema);

import { Schema, model, Document, Types } from "mongoose";

export interface IAppliedImage extends Document {
  user: Types.ObjectId;
  tile: Types.ObjectId;
  roomType: string;
  roomId: Types.ObjectId;

  outputs: {
    sd?: { url: string; key: string; format: string };
    hd?: { url: string; key: string; format: string };
    pdf?: { url: string; key: string; format: string };
  };

  createdAt: Date;
}

const AppliedImageSchema = new Schema<IAppliedImage>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    tile: { type: Schema.Types.ObjectId, ref: "Tile", required: true },

    roomType: { type: String, required: true },
    roomId: { type: Schema.Types.ObjectId, required: true },

    outputs: {
      sd: {
        url: String,
        key: String,
        format: String
      },
      hd: {
        url: String,
        key: String,
        format: String
      },
      pdf: {
        url: String,
        key: String,
        format: String
      }
    }
  },
  { timestamps: true }
);

export default model<IAppliedImage>("AppliedImage", AppliedImageSchema);

import { Schema, model, Types, Document } from "mongoose";

export interface ITile extends Document {
  name: string;
  tileType: "floor" | "wall";
  tileSize: {
    width: number;   // mm
    height: number;  // mm
  };
  grout: {
    defaultSize: number;
    min: number;
    max: number;
  };
  texture: {
    tile: {
      url: string;
      key: string;
      width: number;
      height: number;
    };
    normal?: {
      url: string;
      key: string;
    };
  };
  createdBy: Types.ObjectId;
}

const TileSchema = new Schema<ITile>(
  {
    name: { type: String, required: true },

    tileType: { type: String, enum: ["floor", "wall"], required: true },

    tileSize: {
      width: Number,
      height: Number
    },

    grout: {
      defaultSize: Number,
      min: Number,
      max: Number
    },

    texture: {
      tile: {
        url: String,
        key: String,
        width: Number,
        height: Number
      },
      normal: {
        url: String,
        key: String
      }
    },

    createdBy: { type: Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true }
);

export default model<ITile>("Tile", TileSchema);

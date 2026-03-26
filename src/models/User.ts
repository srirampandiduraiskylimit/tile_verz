import { Schema, model, Document } from "mongoose";

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  role: "superAdmin" | "admin" | "user";
  isActive: boolean;
  /** Incremented on login to invalidate older JWTs (single active session). */
  sessionVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true },
    email: { type: String, unique: true, index: true },
    password: { type: String, required: true },
    role: { type: String, enum: ["superAdmin", "admin", "user"], default: "user" },
    isActive: { type: Boolean, default: true },
    sessionVersion: { type: Number, default: 0 }
  },
  { timestamps: true }
);

export default model<IUser>("User", UserSchema);

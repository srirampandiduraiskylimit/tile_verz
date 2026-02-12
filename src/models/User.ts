import { Schema, model, Document } from "mongoose";

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  role: "superAdmin" | "admin" | "user";
  isActive: boolean;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true },
    email: { type: String, unique: true, index: true },
    password: { type: String, required: true },
    role: { type: String, enum: ["superAdmin", "admin", "user"], default: "user" },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export default model<IUser>("User", UserSchema);

import { Request } from "express";
import { Types } from "mongoose";

export interface AuthRequest extends Request {
  user?: {
    id: string | Types.ObjectId;
    email?: string;
    name?: string;
    role?: string;
  };
}

import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { AuthRequest } from "../types/express";
import User from "../models/User";

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];

    if (!token) {
      return res.status(401).json({ error: "No token provided" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || "your-super-secret-jwt-key-change-this-in-production") as {
      id: string;
      role: string;
      email?: string;
      name?: string;
      sv?: number;
    };

    // Enforce "single active login": token session version must match the user's current sessionVersion.
    const user = await User.findById(decoded.id).select("_id role email name isActive sessionVersion").lean();
    if (!user) {
      return res.status(401).json({ error: "Invalid or expired token" });
    }
    if (user.isActive === false) {
      return res.status(403).json({ error: "Account is deactivated. Contact administrator." });
    }
    const tokenSv = typeof decoded.sv === "number" ? decoded.sv : 0;
    const userSv = typeof (user as any).sessionVersion === "number" ? (user as any).sessionVersion : 0;
    if (tokenSv !== userSv) {
      return res.status(401).json({ error: "Session expired due to another login" });
    }

    req.user = {
      id: String(user._id),
      role: user.role,
      email: user.email,
      name: user.name,
    };

    next();
  } catch (error) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
};

export const requireAdmin = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.user?.role !== "admin" && req.user?.role !== "superAdmin") {
    return res.status(403).json({ error: "Admin access required" });
  }
  next();
};

export const requireSuperAdmin = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.user?.role !== "superAdmin") {
    return res.status(403).json({ error: "Admin access required" });
  }
  next();
};

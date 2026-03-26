import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { AuthRequest } from "../types/express";
import User from "../models/User";

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

async function enforceOneYearExpiryIfNeeded(userId: string) {
  const doc = await User.findById(userId).select("_id role isActive createdAt").lean();
  if (!doc) return { ok: false as const, reason: "missing" as const };
  if (doc.isActive === false) return { ok: false as const, reason: "inactive" as const };
  // Apply expiry only for normal users.
  if (doc.role !== "user") return { ok: true as const };
  const createdAt = (doc as any).createdAt ? new Date((doc as any).createdAt).getTime() : 0;
  if (!createdAt) return { ok: true as const };
  const expired = Date.now() - createdAt >= ONE_YEAR_MS;
  if (!expired) return { ok: true as const };
  await User.findByIdAndUpdate(userId, { $set: { isActive: false } });
  return { ok: false as const, reason: "expired" as const };
}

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

    // Enforce 1-year expiry for normal users (auto-deactivate on next request)
    const expiry = await enforceOneYearExpiryIfNeeded(decoded.id);
    if (!expiry.ok) {
      if (expiry.reason === "expired") {
        return res.status(403).json({ error: "Account expired. Contact administrator." });
      }
    }

    // Enforce "single active login": token session version must match the user's current sessionVersion.
    const user = await User.findById(decoded.id).select("_id role email name isActive sessionVersion createdAt").lean();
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

/** Like authenticate, but does nothing when token is missing. */
export const optionalAuthenticate = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  const token = header?.split(" ")[1];
  if (!token) return next();
  return authenticate(req, res, next);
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

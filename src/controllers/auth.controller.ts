import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User";
import Subscription from "../models/Subscription";
import { AuthRequest } from "../types/express";
import { notifyUserCreated, notifyUserStatusChange, notifyUserDeleted } from "../utils/emailService";

/** Signup: create user or admin. Body: { name, email, password, role?: 'user' | 'admin' } */
export const signup = async (req: Request, res: Response) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email, and password are required" });
    }
    const allowedRole = role === "admin" || role === "user" ? role : "user";
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: "User with this email already exists" });
    }

    const notificationSent = await notifyUserCreated({
      name,
      email,
      role: allowedRole,
      createdBy: "signup",
    });
    if (!notificationSent) {
      return res.status(503).json({
        error: "Signup failed: email notification could not be sent. Configure SMTP in .env",
      });
    }

    const hash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password: hash, role: allowedRole });
    res.status(201).json({
      message: "User created",
      user: { id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive }
    });
  } catch (error: any) {
    console.error("Signup error:", error);
    if (error.code === 11000) return res.status(400).json({ error: "User with this email already exists" });
    res.status(500).json({ error: "Signup failed" });
  }
};

/** Create user (superAdmin only). Body: { name, email, password, role: 'admin' | 'user' } */
/** Requires email notification to succeed — user is NOT created if notification fails */
export const createUser = async (req: AuthRequest, res: Response) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email, and password are required" });
    }
    const requestedRole = role === "admin" || role === "user" ? role : "user";
    // Admins can only create normal users; superAdmin can create admin or user.
    const allowedRole = req.user?.role === "superAdmin" ? requestedRole : "user";
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: "User with this email already exists" });
    }

    const createdBy = req.user?.email || req.user?.name || "superAdmin";
    const notificationSent = await notifyUserCreated({
      name,
      email,
      role: allowedRole,
      createdBy,
    });
    if (!notificationSent) {
      return res.status(503).json({
        error: "Cannot create user: email notification failed. Configure SMTP (SMTP_USER, SMTP_PASS, NOTIFICATION_EMAIL) in .env",
      });
    }

    const hash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password: hash, role: allowedRole });
    res.status(201).json({
      message: "User created",
      user: { id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive }
    });
  } catch (error: any) {
    console.error("Create user error:", error);
    if (error.code === 11000) return res.status(400).json({ error: "User with this email already exists" });
    res.status(500).json({ error: "Failed to create user" });
  }
};

/** Create user (admin allowed) but ONLY role=user. */
export const createUserAsAdmin = async (req: AuthRequest, res: Response) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email, and password are required" });
    }
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: "User with this email already exists" });
    }

    const createdBy = req.user?.email || req.user?.name || "admin";
    const notificationSent = await notifyUserCreated({
      name,
      email,
      role: "user",
      createdBy,
    });
    if (!notificationSent) {
      return res.status(503).json({
        error: "Cannot create user: email notification failed. Configure SMTP (SMTP_USER, SMTP_PASS, NOTIFICATION_EMAIL) in .env",
      });
    }

    const hash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password: hash, role: "user" });
    return res.status(201).json({
      message: "User created",
      user: { id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive },
    });
  } catch (error: any) {
    console.error("Create user (admin) error:", error);
    if (error.code === 11000) return res.status(400).json({ error: "User with this email already exists" });
    return res.status(500).json({ error: "Failed to create user" });
  }
};

/** List users. Admin: only role=user. SuperAdmin: admin + user (excludes superAdmin). */
export const listUsers = async (req: AuthRequest, res: Response) => {
  try {
    const roleFilter = req.user?.role === "admin"
      ? { role: "user" }
      : { role: { $in: ["admin", "user"] } };
    const users = await User.find(roleFilter).select("-password").sort({ createdAt: -1 });
    res.json(users);
  } catch (error: any) {
    console.error("List users error:", error);
    res.status(500).json({ error: "Failed to list users" });
  }
};

/** Update user active status (superAdmin only). Body: { isActive: boolean } */
export const updateUserStatus = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;
    if (typeof isActive !== "boolean") {
      return res.status(400).json({ error: "isActive must be true or false" });
    }
    const user = await User.findOneAndUpdate(
      { _id: id, role: { $in: ["admin", "user"] } },
      { $set: { isActive } },
      { new: true }
    ).select("-password");
    if (!user) return res.status(404).json({ error: "User not found or cannot be updated" });

    const changedBy = req.user?.email || req.user?.name || "superAdmin";
    await notifyUserStatusChange({
      name: user.name,
      email: user.email,
      isActive,
      changedBy,
    });

    res.json({ message: isActive ? "User activated" : "User deactivated", user });
  } catch (error: any) {
    console.error("Update user status error:", error);
    res.status(500).json({ error: "Failed to update status" });
  }
};

/** Delete user (superAdmin only). Cannot delete superAdmin. */
export const deleteUser = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const user = await User.findOne({ _id: id, role: { $in: ["admin", "user"] } });
    if (!user) return res.status(404).json({ error: "User not found or cannot be deleted" });

    const deletedBy = req.user?.email || req.user?.name || "superAdmin";
    await notifyUserDeleted({
      name: user.name,
      email: user.email,
      role: user.role,
      deletedBy,
    });

    await User.findByIdAndDelete(id);
    res.json({ message: "User deleted" });
  } catch (error: any) {
    console.error("Delete user error:", error);
    res.status(500).json({ error: "Failed to delete user" });
  }
};

/** UI helper: which roles can the current account create? */
export const getCreatableRoles = async (req: AuthRequest, res: Response) => {
  const role = req.user?.role;
  if (role === "superAdmin") return res.json(["admin", "user"]);
  if (role === "admin") return res.json(["user"]);
  return res.status(403).json({ error: "Admin access required" });
};

export const login = async (req: AuthRequest, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ error: "Invalid credentials" });
    if (user.isActive === false) return res.status(403).json({ error: "Account is deactivated. Contact administrator." });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: "Invalid credentials" });

    // Single active session: invalidate any previous JWTs for this user.
    user.sessionVersion = (user.sessionVersion || 0) + 1;
    await user.save();

    const jwtSecret = process.env.JWT_SECRET || "your-super-secret-jwt-key-change-this-in-production";
    const jwtExpire = process.env.JWT_EXPIRE || "7d"; // e.g. "7d", "24h" - do not allow tokens to exceed this
    const token = jwt.sign(
      { id: user._id.toString(), role: user.role, email: user.email, name: user.name, sv: user.sessionVersion },
      jwtSecret,
      { expiresIn: jwtExpire } as jwt.SignOptions
    );

    res.json({ 
      token, 
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }, 
      message: "Login successful" 
    });
  } catch (error: any) {
    console.error("Login error:", error);
    res.status(500).json({ error: "Login failed" });
  }
};

export const getProfile = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const user = await User.findById(req.user.id).select("-password");
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json(user);
  } catch (error: any) {
    console.error("Error fetching profile:", error);
    res.status(500).json({ error: "Failed to fetch profile" });
  }
};

export const updateProfile = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    const { name, email, password } = req.body;
    const updateData: any = { name, email };
    if (password) {
      updateData.password = await bcrypt.hash(password, 10);
    }
    const user = await User.findByIdAndUpdate(req.user.id, updateData, { new: true }).select("-password");
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json({ message: "Profile updated", user });
  } catch (error: any) {
    console.error("Error updating profile:", error);
    res.status(500).json({ error: "Failed to update profile" });
  }
};

export const deleteProfile = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    await User.findByIdAndDelete(req.user.id);
    res.json({ message: "User deleted" });
  } catch (error: any) {
    console.error("Error deleting profile:", error);
    res.status(500).json({ error: "Failed to delete profile" });
  }
};

export const getAllUsers = async (_req: AuthRequest, res: Response) => {
    const users = await User.find().select("-password");
    res.json(users);
};
export const getUserById = async (req: AuthRequest, res: Response) => {
    const user = await User.findById(req.params.id).select("-password");
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json(user);
};

export const renewSubscription = async (req: AuthRequest, res: Response) => {
  try {
    const { plan, durationDays } = req.body;

    if (!req.user) return res.status(401).json({ error: "Unauthorized" });

    const subscription = await Subscription.findOne({ user: req.user?.id, active: true });

    if (subscription) {
      // extend expiry
      subscription.expiryDate = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000);
      subscription.appliedCount = 0; // reset count
      subscription.plan = plan;
      await subscription.save();
    } else {
      // create new subscription
      await Subscription.create({
        user: req.user.id,
        plan,
        maxApplies: 5, // or set based on plan
        appliedCount: 0,
        startDate: new Date(),
        expiryDate: new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000),
        active: true
      });
    }

    res.json({ message: "Subscription renewed successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Subscription renewal failed" });
  }
};

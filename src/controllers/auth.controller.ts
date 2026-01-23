import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User";
import Subscription from "../models/Subscription";
import { AuthRequest } from "../types/express";

export const signup = async (req: AuthRequest, res: Response) => {
  const { name, email, password } = req.body;

  const hash = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, password: hash });

  res.status(201).json({ message: "User created", user });
};

export const login = async (req: AuthRequest, res: Response) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email });
  if (!user) return res.status(401).json({ error: "Invalid credentials" });

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(401).json({ error: "Invalid credentials" });

  const token = jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET!,
    { expiresIn: "7d" }
  );

  res.json({ token, user, message: "Login successful" });
};

export const getProfile = async (req: any, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: "Unauthorized" });
  }
    const user = await User.findById(req.user.id).select("-password");
    res.json(user);
};

export const updateProfile = async (req: any, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: "Unauthorized" });
  }
    const { name, email, password } = req.body;
    const updateData: any = { name, email };
    if (password) {
      updateData.password = await bcrypt.hash(password, 10);
    }
    const user = await User.findByIdAndUpdate(req.user.id, updateData, { new: true }).select("-password");
    res.json({ message: "Profile updated", user });
};

export const deleteProfile = async (req: any, res: Response) => {
  if (!req.user) {
    return res.status(401).json({ error: "Unauthorized" });
  }
    await User.findByIdAndDelete(req.user.id);
    res.json({ message: "User deleted" });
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

import { Response, NextFunction } from "express";
import Subscription from "../models/Subscription";


export const checkSubscription = async (
  req: any,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });

    const subscription = await Subscription.findOne({ 
      user: req.user.id,
      active: true,
      expiryDate: { $gt: new Date() }
    });

    if (!subscription) {
      return res.status(403).json({ error: "No active subscription" });
    }

    if (subscription.appliedCount >= subscription.maxApplies) {
      return res.status(403).json({ error: "Tile apply limit reached" });
    }

    // attach subscription to request for later use
    req.subscription = subscription;

    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Subscription check failed" });
  }
};
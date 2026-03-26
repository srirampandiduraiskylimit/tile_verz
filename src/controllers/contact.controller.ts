import { Response } from "express";
import Contact from "../models/Contact";
import { AuthRequest } from "../types/express";
import User from "../models/User";
import mongoose from "mongoose";

export const submitContact = async (req: AuthRequest, res: Response) => {
  try {
    const { firstName, lastName, email, message } = req.body;

    if (!email || !message) {
      return res.status(400).json({ error: "Email and message are required" });
    }

    await Contact.create({
      // Store logged-in user id when available (optional auth).
      // Use string so Mongoose can cast to ObjectId.
      userId: req.user?.id || undefined,
      firstName: firstName || undefined,
      lastName: lastName || undefined,
      email,
      message,
    });

    res.status(201).json({
      message: "Message received. We will get back to you within 24 hours.",
    });
  } catch (err) {
    console.error("Contact submit error:", err);
    res.status(500).json({ error: "Failed to send message" });
  }
};

/** List contact submissions (admin only). Newest first. */
export const listContacts = async (req: AuthRequest, res: Response) => {
  try {
    const role = req.user?.role;
    if (role !== "admin" && role !== "superAdmin") {
      return res.status(403).json({ error: "Admin access required" });
    }
    // Both admin and superAdmin can view the full list.
    const list = await Contact.find()
      .sort({ createdAt: -1 })
      .lean();
    res.json(list);
  } catch (err) {
    console.error("Contact list error:", err);
    res.status(500).json({ error: "Failed to load contact list" });
  }
};

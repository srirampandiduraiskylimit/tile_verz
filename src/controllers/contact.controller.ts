import { Request, Response } from "express";
import Contact from "../models/Contact";

export const submitContact = async (req: Request, res: Response) => {
  try {
    const { firstName, lastName, email, message } = req.body;

    if (!email || !message) {
      return res.status(400).json({ error: "Email and message are required" });
    }

    await Contact.create({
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
export const listContacts = async (req: Request, res: Response) => {
  try {
    const list = await Contact.find()
      .sort({ createdAt: -1 })
      .lean();
    res.json(list);
  } catch (err) {
    console.error("Contact list error:", err);
    res.status(500).json({ error: "Failed to load contact list" });
  }
};

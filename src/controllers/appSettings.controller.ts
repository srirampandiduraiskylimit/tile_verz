import { Response } from "express";
import AppSettings from "../models/AppSettings";
import { AuthRequest } from "../types/express";

const KEY_IMAGE_CLOUD_STORAGE = "imageCloudStorage";
const DEFAULT_IMAGE_CLOUD_STORAGE = "cloudinary";
const VALID_VALUES = ["cloudinary", "s3"];

async function getSetting(key: string): Promise<string> {
  const doc = await AppSettings.findOne({ key });
  return doc?.value ?? "";
}

export async function getImageCloudStorage(): Promise<"cloudinary" | "s3"> {
  const value = (await getSetting(KEY_IMAGE_CLOUD_STORAGE)).toLowerCase();
  if (VALID_VALUES.includes(value)) return value as "cloudinary" | "s3";
  return DEFAULT_IMAGE_CLOUD_STORAGE as "cloudinary";
}

/**
 * GET /api/app-settings
 * Returns app-wide settings (e.g. image cloud storage). No auth required so Settings page can show current.
 */
export const getAppSettings = async (_req: AuthRequest, res: Response) => {
  try {
    const imageCloudStorage = await getImageCloudStorage();
    res.json({ imageCloudStorage });
  } catch (err) {
    console.error("Get app settings error:", err);
    res.status(500).json({ error: "Failed to get settings" });
  }
};

/**
 * PATCH /api/app-settings
 * Update app settings (admin only). Body: { imageCloudStorage?: 'cloudinary' | 's3' }
 */
export const updateAppSettings = async (req: AuthRequest, res: Response) => {
  try {
    const { imageCloudStorage } = req.body || {};
    if (imageCloudStorage !== undefined) {
      const value = String(imageCloudStorage).toLowerCase();
      if (!VALID_VALUES.includes(value)) {
        return res.status(400).json({ error: "imageCloudStorage must be 'cloudinary' or 's3'" });
      }
      await AppSettings.findOneAndUpdate(
        { key: KEY_IMAGE_CLOUD_STORAGE },
        { $set: { value } },
        { upsert: true, new: true }
      );
    }
    const current = await getImageCloudStorage();
    res.json({ imageCloudStorage: current, message: "Settings updated" });
  } catch (err) {
    console.error("Update app settings error:", err);
    res.status(500).json({ error: "Failed to update settings" });
  }
};

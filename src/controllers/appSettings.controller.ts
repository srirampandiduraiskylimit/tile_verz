import { Response } from "express";
import AppSettings from "../models/AppSettings";
import { AuthRequest } from "../types/express";

const KEY_IMAGE_CLOUD_STORAGE = "imageCloudStorage";
const DEFAULT_IMAGE_CLOUD_STORAGE = "cloudinary";
const VALID_VALUES = ["cloudinary", "s3"];

const KEY_TILE_PICKER_MODE = "tilePickerMode";
const DEFAULT_TILE_PICKER_MODE = "dropdown"; // 'dropdown' | 'fullList'

const KEY_ROLE_FEATURES = "roleFeatures";
const DEFAULT_ROLE_FEATURES = {
  admin: { canUploadTiles: true, canDeleteOwnTiles: true },
  user: { canUploadTiles: true, canDeleteOwnTiles: true },
};

async function getSetting(key: string): Promise<string> {
  const doc = await AppSettings.findOne({ key });
  return doc?.value ?? "";
}

async function setSetting(key: string, value: string): Promise<void> {
  await AppSettings.findOneAndUpdate(
    { key },
    { $set: { value } },
    { upsert: true, new: true }
  );
}

export async function getImageCloudStorage(): Promise<"cloudinary" | "s3"> {
  const value = (await getSetting(KEY_IMAGE_CLOUD_STORAGE)).toLowerCase();
  if (VALID_VALUES.includes(value)) return value as "cloudinary" | "s3";
  return DEFAULT_IMAGE_CLOUD_STORAGE as "cloudinary";
}

async function getTilePickerMode(): Promise<"dropdown" | "fullList"> {
  const raw = (await getSetting(KEY_TILE_PICKER_MODE)).toLowerCase();
  if (raw === "fulllist") return "fullList";
  if (raw === "dropdown") return "dropdown";
  return DEFAULT_TILE_PICKER_MODE as "dropdown";
}

async function getRoleFeatures(): Promise<typeof DEFAULT_ROLE_FEATURES> {
  const raw = await getSetting(KEY_ROLE_FEATURES);
  if (!raw) return DEFAULT_ROLE_FEATURES;
  try {
    const parsed = JSON.parse(raw);
    return {
      admin: {
        canUploadTiles:
          parsed?.admin?.canUploadTiles !== undefined
            ? !!parsed.admin.canUploadTiles
            : DEFAULT_ROLE_FEATURES.admin.canUploadTiles,
        canDeleteOwnTiles:
          parsed?.admin?.canDeleteOwnTiles !== undefined
            ? !!parsed.admin.canDeleteOwnTiles
            : DEFAULT_ROLE_FEATURES.admin.canDeleteOwnTiles,
      },
      user: {
        canUploadTiles:
          parsed?.user?.canUploadTiles !== undefined
            ? !!parsed.user.canUploadTiles
            : DEFAULT_ROLE_FEATURES.user.canUploadTiles,
        canDeleteOwnTiles:
          parsed?.user?.canDeleteOwnTiles !== undefined
            ? !!parsed.user.canDeleteOwnTiles
            : DEFAULT_ROLE_FEATURES.user.canDeleteOwnTiles,
      },
    };
  } catch {
    return DEFAULT_ROLE_FEATURES;
  }
}

/**
 * GET /api/app-settings
 * Returns app-wide settings for the UI (image storage, tile picker mode, role features).
 */
export const getAppSettings = async (_req: AuthRequest, res: Response) => {
  try {
    const [imageCloudStorage, tilePickerMode, roleFeatures] = await Promise.all([
      getImageCloudStorage(),
      getTilePickerMode(),
      getRoleFeatures(),
    ]);
    res.json({ imageCloudStorage, tilePickerMode, roleFeatures });
  } catch (err) {
    console.error("Get app settings error:", err);
    res.status(500).json({ error: "Failed to get settings" });
  }
};

/**
 * PATCH /api/app-settings
 * Update app settings (admin only).
 * Body:
 *  {
 *    imageCloudStorage?: 'cloudinary' | 's3',
 *    tilePickerMode?: 'dropdown' | 'fullList',
 *    roleFeatures?: { admin: { canUploadTiles?: boolean, canDeleteOwnTiles?: boolean }, user: { canUploadTiles?: boolean, canDeleteOwnTiles?: boolean } }
 *  }
 */
export const updateAppSettings = async (req: AuthRequest, res: Response) => {
  try {
    const { imageCloudStorage, tilePickerMode, roleFeatures } = req.body || {};

    if (imageCloudStorage !== undefined) {
      const value = String(imageCloudStorage).toLowerCase();
      if (!VALID_VALUES.includes(value)) {
        return res
          .status(400)
          .json({ error: "imageCloudStorage must be 'cloudinary' or 's3'" });
      }
      await setSetting(KEY_IMAGE_CLOUD_STORAGE, value);
    }

    if (tilePickerMode !== undefined) {
      const mode = String(tilePickerMode) === "fullList" ? "fullList" : "dropdown";
      await setSetting(KEY_TILE_PICKER_MODE, mode);
    }

    if (roleFeatures !== undefined) {
      // Shallow-merge with existing defaults to avoid losing fields
      const current = await getRoleFeatures();
      const next = {
        admin: {
          canUploadTiles:
            roleFeatures?.admin?.canUploadTiles !== undefined
              ? !!roleFeatures.admin.canUploadTiles
              : current.admin.canUploadTiles,
          canDeleteOwnTiles:
            roleFeatures?.admin?.canDeleteOwnTiles !== undefined
              ? !!roleFeatures.admin.canDeleteOwnTiles
              : current.admin.canDeleteOwnTiles,
        },
        user: {
          canUploadTiles:
            roleFeatures?.user?.canUploadTiles !== undefined
              ? !!roleFeatures.user.canUploadTiles
              : current.user.canUploadTiles,
          canDeleteOwnTiles:
            roleFeatures?.user?.canDeleteOwnTiles !== undefined
              ? !!roleFeatures.user.canDeleteOwnTiles
              : current.user.canDeleteOwnTiles,
        },
      };
      await setSetting(KEY_ROLE_FEATURES, JSON.stringify(next));
    }

    const [currentStorage, currentMode, currentRoleFeatures] = await Promise.all([
      getImageCloudStorage(),
      getTilePickerMode(),
      getRoleFeatures(),
    ]);
    res.json({
      imageCloudStorage: currentStorage,
      tilePickerMode: currentMode,
      roleFeatures: currentRoleFeatures,
      message: "Settings updated",
    });
  } catch (err) {
    console.error("Update app settings error:", err);
    res.status(500).json({ error: "Failed to update settings" });
  }
};

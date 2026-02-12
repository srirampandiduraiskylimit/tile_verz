import { Request, Response } from "express";
import { DeleteObjectCommand, ListObjectsV2Command, PutObjectCommand } from "@aws-sdk/client-s3";
import { s3 } from "../utils/s3";
import { cloudinary, isCloudinaryConfigured } from "../utils/cloudinary";
import { getImageCloudStorage } from "./appSettings.controller";

const BUCKET = process.env.AWS_S3_BUCKET_NAME;
const REGION = process.env.AWS_REGION || "us-east-1";
const ROOMS_PREFIX = "rooms/";
const EXPORTS_PREFIX = "exports/";

function getS3PublicUrl(key: string): string {
  if (process.env.AWS_S3_PUBLIC_BASE_URL) {
    return `${process.env.AWS_S3_PUBLIC_BASE_URL.replace(/\/$/, "")}/${key}`;
  }
  return `https://${BUCKET}.s3.${REGION}.amazonaws.com/${key}`;
}

/**
 * GET /api/rooms/images
 * List room images from the configured cloud (Cloudinary by default, or S3).
 */
export const listRoomImages = async (_req: Request, res: Response) => {
  try {
    const uploadService = await getImageCloudStorage();
    if (uploadService === "cloudinary") {
      if (!isCloudinaryConfigured()) {
        return res.status(503).json({ error: "Cloudinary not configured. Set CLOUDINARY_* in .env" });
      }
      const result = await cloudinary.api.resources({
        type: "upload",
        prefix: "rooms/",
        max_results: 200,
      });
      const items = (result.resources || []).map((r: any) => {
        const name = (r.public_id || "").split("/").pop() || "";
        const filename = name + (r.format ? "." + r.format : "");
        return {
          filename,
          key: r.public_id,
          url: r.secure_url,
        };
      });
      return res.json(items);
    }

    if (uploadService === "s3") {
      if (!BUCKET) {
        return res.status(503).json({ error: "S3 not configured. Set AWS_S3_BUCKET_NAME in .env" });
      }
      const out = await s3.send(
        new ListObjectsV2Command({
          Bucket: BUCKET,
          Prefix: ROOMS_PREFIX,
          MaxKeys: 200,
        })
      );
      const contents = out.Contents || [];
      const items = contents
        .filter((o) => o.Key && /\.(webp|jpg|jpeg|png)$/i.test(o.Key))
        .map((o) => ({
          filename: o.Key!.replace(ROOMS_PREFIX, ""),
          key: o.Key,
          url: getS3PublicUrl(o.Key!),
        }));
      return res.json(items);
    }

    return res.status(503).json({ error: "Image storage not configured. Use Settings to choose Cloudinary or S3 and set .env keys." });
  } catch (err) {
    console.error("List room images error:", err);
    res.status(500).json({ error: "Failed to list room images" });
  }
};

/**
 * POST /api/rooms/upload
 * Upload room image to configured cloud (Cloudinary default or S3).
 * With Cloudinary: expects multer memory storage (req.file.buffer).
 * With S3: expects multer-s3 or we upload buffer via PutObject.
 */
export const uploadRoomImage = async (req: Request, res: Response) => {
  try {
    const uploadService = await getImageCloudStorage();
    const file = (req as any).file;

    if (uploadService === "cloudinary") {
      if (!isCloudinaryConfigured()) {
        return res.status(503).json({ error: "Cloudinary not configured" });
      }
      if (!file || !file.buffer) {
        return res.status(400).json({ error: "No image file provided" });
      }
      const base64 = file.buffer.toString("base64");
      const dataUri = `data:${file.mimetype || "image/png"};base64,${base64}`;
      const baseName = (file.originalname || "room").replace(/\.[^.]+$/, "") || "room";
      const safeName = baseName.replace(/[^a-z0-9-_]/gi, "_").slice(0, 80);
      const result = await cloudinary.uploader.upload(dataUri, {
        folder: "rooms",
        public_id: `room_${Date.now()}_${safeName}`,
        overwrite: true,
      });
      const filename = (result.public_id?.split("/").pop() || "room") + (result.format ? "." + result.format : "");
      return res.status(201).json({
        filename,
        key: result.public_id,
        url: result.secure_url,
        message: "Room image saved to Cloudinary",
      });
    }

    if (uploadService === "s3") {
      if (!BUCKET) {
        return res.status(503).json({ error: "S3 not configured. Set AWS_* in .env or switch to Cloudinary in Settings." });
      }
      if (!file || !file.buffer) {
        return res.status(400).json({ error: "No image file provided" });
      }
      const ext = (file.originalname && file.originalname.split(".").pop())?.toLowerCase() || "jpg";
      const key = `${ROOMS_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      await s3.send(
        new PutObjectCommand({
          Bucket: BUCKET,
          Key: key,
          Body: file.buffer,
          ContentType: file.mimetype || `image/${ext}`,
        })
      );
      const url = getS3PublicUrl(key);
      return res.status(201).json({
        filename: key.replace(ROOMS_PREFIX, ""),
        key,
        url,
        message: "Room image saved to S3",
      });
    }

    return res.status(503).json({ error: "Image storage not configured. Use Settings to choose Cloudinary or S3." });
  } catch (err) {
    console.error("Upload room image error:", err);
    res.status(500).json({ error: "Failed to save room image" });
  }
};

/**
 * POST /api/rooms/export
 * Export design image to configured cloud (Cloudinary or S3).
 */
export const exportRoomDesign = async (req: Request, res: Response) => {
  try {
    const uploadService = await getImageCloudStorage();
    const dataUrl = (req.body?.image as string) || "";
    const match = dataUrl.match(/^data:image\/(\w+);base64,(.+)$/);
    if (!match) {
      return res.status(400).json({ error: "Invalid image: expect data URL (data:image/...;base64,...)" });
    }
    const ext = match[1] === "png" ? "png" : "jpg";
    const base64 = match[2];
    const buffer = Buffer.from(base64, "base64");

    if (uploadService === "cloudinary") {
      if (!isCloudinaryConfigured()) {
        return res.status(503).json({ error: "Cloudinary not configured" });
      }
      const dataUri = `data:image/${ext};base64,${base64}`;
      const result = await cloudinary.uploader.upload(dataUri, {
        folder: EXPORTS_PREFIX.replace(/\/$/, ""),
        public_id: `design-${Date.now()}`,
        overwrite: true,
      });
      return res.status(201).json({
        url: result.secure_url,
        key: result.public_id,
        message: "Design saved to Cloudinary",
      });
    }

    if (uploadService === "s3" && BUCKET) {
      const key = `${EXPORTS_PREFIX}${Date.now()}-design.${ext}`;
      await s3.send(
        new PutObjectCommand({
          Bucket: BUCKET,
          Key: key,
          Body: buffer,
          ContentType: `image/${ext}`,
        })
      );
      return res.status(201).json({
        url: getS3PublicUrl(key),
        key,
        message: "Design saved to S3",
      });
    }

    return res.status(503).json({ error: "Export not configured" });
  } catch (err) {
    console.error("Export room design error:", err);
    res.status(500).json({ error: "Failed to save design image" });
  }
};

/**
 * DELETE /api/rooms/images
 * Delete a room image by key (from list response). Body: { key: string } or query: ?key=...
 * Cloudinary: key is public_id. S3: key is full object key (e.g. "rooms/xxx.png").
 */
export const deleteRoomImage = async (req: Request, res: Response) => {
  try {
    const key = (req.body?.key ?? req.query?.key) as string;
    if (!key || typeof key !== "string" || !key.trim()) {
      return res.status(400).json({ error: "Missing key. Send { key: string } in body or ?key= in query." });
    }
    const uploadService = await getImageCloudStorage();

    if (uploadService === "cloudinary") {
      if (!isCloudinaryConfigured()) {
        return res.status(503).json({ error: "Cloudinary not configured" });
      }
      const publicId = key.replace(/\.(webp|jpg|jpeg|png)$/i, ""); // Cloudinary public_id often has no extension
      await cloudinary.uploader.destroy(publicId);
      return res.json({ message: "Room image deleted from Cloudinary" });
    }

    if (uploadService === "s3") {
      if (!BUCKET) {
        return res.status(503).json({ error: "S3 not configured" });
      }
      const s3Key = key.startsWith(ROOMS_PREFIX) ? key : `${ROOMS_PREFIX}${key}`;
      await s3.send(
        new DeleteObjectCommand({
          Bucket: BUCKET,
          Key: s3Key,
        })
      );
      return res.json({ message: "Room image deleted from S3" });
    }

    return res.status(503).json({ error: "Image storage not configured" });
  } catch (err) {
    console.error("Delete room image error:", err);
    res.status(500).json({ error: "Failed to delete room image" });
  }
};

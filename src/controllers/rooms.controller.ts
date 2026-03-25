import { Request, Response } from "express";
import { Types } from "mongoose";
import { DeleteObjectCommand, ListObjectsV2Command, PutObjectCommand } from "@aws-sdk/client-s3";
import { s3 } from "../utils/s3";
import { cloudinary, isCloudinaryConfigured } from "../utils/cloudinary";
import { getImageCloudStorage } from "./appSettings.controller";
import RoomAsset from "../models/RoomAsset";
import VisualizerTileAsset from "../models/VisualizerTileAsset";
import User from "../models/User";
import { AuthRequest } from "../types/express";

const BUCKET = process.env.AWS_S3_BUCKET_NAME;
const REGION = process.env.AWS_REGION || "us-east-1";
const ROOMS_PREFIX = "rooms/";
const EXPORTS_PREFIX = "exports/";
const DEFAULT_TILE_PREFIX = "tiles-default/";
const DEFAULT_ROOM_CATEGORIES = [
  "living-room",
  "kitchen",
  "bedroom",
  "bathroom",
  "hall",
  "outdoor",
  "portico",
  "balcony",
  "staircase",
];

function normalizeCategory(value?: string): string {
  const raw = (value || "living-room").trim().toLowerCase();
  return raw.replace(/\s+/g, "-");
}

/** Super-admin upload: default = global library for everyone; particular = only the chosen admin/user. */
function parseSuperAdminTileUploadScope(body: Record<string, unknown>): "default" | "particular" {
  const raw = String(body.uploadScope ?? body.tileScope ?? "")
    .trim()
    .toLowerCase();
  if (raw === "particular") return "particular";
  return "default";
}

function parseVisibilityMode(body: Record<string, unknown>): "default" | "particular" {
  const raw = String(body.visibilityMode ?? body.uploadScope ?? body.tileScope ?? "")
    .trim()
    .toLowerCase();
  return raw === "particular" ? "particular" : "default";
}

function parseAssignedUserIds(body: Record<string, unknown>): string[] {
  const raw = body.assignedUserIds ?? body.assigneeUserIds ?? body.assigneeUserId ?? body.ownerUserId ?? body.targetUserId;
  if (Array.isArray(raw)) return raw.map((v) => String(v).trim()).filter(Boolean);
  if (raw === undefined || raw === null) return [];
  const single = String(raw).trim();
  if (!single) return [];

  // Handle multipart form-data where arrays are often sent as JSON strings or comma-separated
  // Examples:
  // - assignedUserIds: '["id1","id2"]'
  // - assignedUserIds: 'id1,id2'
  // - assignedUserIds: 'id1'
  if ((single.startsWith("[") && single.endsWith("]")) || (single.startsWith("\"") && single.endsWith("\""))) {
    try {
      const parsed = JSON.parse(single);
      if (Array.isArray(parsed)) return parsed.map((v) => String(v).trim()).filter(Boolean);
      if (typeof parsed === "string") return [parsed.trim()].filter(Boolean);
    } catch {
      // fall through
    }
  }

  if (single.includes(",")) {
    return single
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
  }

  return [single];
}

function sanitizeName(value?: string): string {
  return (value || "asset")
    .trim()
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-z0-9-_]/gi, "_")
    .slice(0, 80);
}

function getS3PublicUrl(key: string): string {
  if (process.env.AWS_S3_PUBLIC_BASE_URL) {
    return `${process.env.AWS_S3_PUBLIC_BASE_URL.replace(/\/$/, "")}/${key}`;
  }
  return `https://${BUCKET}.s3.${REGION}.amazonaws.com/${key}`;
}

type UploadResult = {
  filename: string;
  key: string;
  url: string;
};

async function uploadImageToConfiguredCloud(file: any, prefix: string): Promise<UploadResult> {
  const uploadService = await getImageCloudStorage();
  if (!file || !file.buffer) {
    throw new Error("No image file provided");
  }

  if (uploadService === "cloudinary") {
    if (!isCloudinaryConfigured()) throw new Error("Cloudinary not configured");
    const base64 = file.buffer.toString("base64");
    const dataUri = `data:${file.mimetype || "image/png"};base64,${base64}`;
    const safeName = sanitizeName(file.originalname);
    const publicId = `${prefix.replace(/\/$/, "")}/${Date.now()}_${safeName}`;
    const result = await cloudinary.uploader.upload(dataUri, {
      folder: prefix.replace(/\/$/, ""),
      public_id: publicId.split("/").pop(),
      overwrite: true,
    });
    const filename = (result.public_id?.split("/").pop() || safeName) + (result.format ? "." + result.format : "");
    return {
      filename,
      key: result.public_id,
      url: result.secure_url,
    };
  }

  if (uploadService === "s3") {
    if (!BUCKET) throw new Error("S3 not configured. Set AWS_S3_BUCKET_NAME in .env");
    const ext = (file.originalname && file.originalname.split(".").pop())?.toLowerCase() || "jpg";
    const key = `${prefix}${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    await s3.send(
      new PutObjectCommand({
        Bucket: BUCKET,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype || `image/${ext}`,
      })
    );
    return {
      filename: key.replace(prefix, ""),
      key,
      url: getS3PublicUrl(key),
    };
  }

  throw new Error("Image storage not configured. Use Settings to choose Cloudinary or S3.");
}

async function deleteFromConfiguredCloud(rawKey: string, fallbackPrefix: string): Promise<void> {
  const uploadService = await getImageCloudStorage();
  const key = rawKey.startsWith(fallbackPrefix) ? rawKey : `${fallbackPrefix}${rawKey}`;

  if (uploadService === "cloudinary") {
    if (!isCloudinaryConfigured()) throw new Error("Cloudinary not configured");
    const publicId = rawKey.replace(/\.(webp|jpg|jpeg|png)$/i, "");
    await cloudinary.uploader.destroy(publicId);
    return;
  }

  if (uploadService === "s3") {
    if (!BUCKET) throw new Error("S3 not configured");
    await s3.send(
      new DeleteObjectCommand({
        Bucket: BUCKET,
        Key: key,
      })
    );
    return;
  }

  throw new Error("Image storage not configured");
}

/**
 * GET /api/rooms/images
 * List room images from the configured cloud (Cloudinary by default, or S3).
 */
export const listRoomImages = async (_req: Request, res: Response) => {
  try {
    const req = _req as Request & { query: { category?: string } };
    const category = req.query?.category ? normalizeCategory(req.query.category) : null;

    const stored = await RoomAsset.find(category ? { category } : {}).sort({ createdAt: -1 }).lean();
    if (stored.length > 0 || category) {
      return res.json(
        stored.map((item) => ({
          id: String(item._id),
          filename: item.filename,
          key: item.key,
          url: item.url,
          category: item.category,
        }))
      );
    }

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
          category: "living-room",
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
          category: "living-room",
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
 * GET /api/rooms/categories
 */
export const listRoomCategories = async (_req: Request, res: Response) => {
  try {
    const distinct = await RoomAsset.distinct("category");
    const categories = Array.from(new Set([...DEFAULT_ROOM_CATEGORIES, ...distinct])).filter(Boolean);
    return res.json(categories);
  } catch (err) {
    console.error("List room categories error:", err);
    return res.status(500).json({ error: "Failed to list room categories" });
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
    const file = (req as any).file;
    if (!file || !file.buffer) {
      return res.status(400).json({ error: "No image file provided" });
    }
    const category = normalizeCategory((req.body?.category as string) || "living-room");
    const upload = await uploadImageToConfiguredCloud(file, ROOMS_PREFIX);

    const stored = await RoomAsset.findOneAndUpdate(
      { key: upload.key },
      {
        filename: upload.filename,
        key: upload.key,
        url: upload.url,
        category,
        uploadedByRole: (req as AuthRequest).user?.role || "unknown",
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return res.status(201).json({
      id: String(stored._id),
      filename: stored.filename,
      key: stored.key,
      url: stored.url,
      category: stored.category,
      message: "Room image uploaded",
    });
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
    const id = req.params?.id;
    const key = (req.body?.key ?? req.query?.key) as string | undefined;
    const doc = id ? await RoomAsset.findById(id) : key ? await RoomAsset.findOne({ key }) : null;
    const deleteKey = doc?.key || key;
    if (!deleteKey) {
      return res.status(400).json({ error: "Missing identifier. Use /images/:id or send key." });
    }

    await deleteFromConfiguredCloud(deleteKey, ROOMS_PREFIX);
    if (doc) await RoomAsset.deleteOne({ _id: doc._id });

    return res.json({ message: "Room image deleted" });
  } catch (err) {
    console.error("Delete room image error:", err);
    res.status(500).json({ error: "Failed to delete room image" });
  }
};

/**
 * GET /api/rooms/tiles
 */
export const listVisualizerTiles = async (req: AuthRequest, res: Response) => {
  try {
    const category = req.query?.category ? normalizeCategory(String(req.query.category)) : undefined;
    const surfaceType = req.query?.surfaceType ? String(req.query.surfaceType) : undefined;
    const width = req.query?.width ? Number(req.query.width) : undefined;
    const height = req.query?.height ? Number(req.query.height) : undefined;

    const filter: Record<string, unknown> = {};
    if (category) filter.category = category;
    if (surfaceType) filter.surfaceType = surfaceType;
    if (typeof width === "number" && !Number.isNaN(width)) filter["size.width"] = width;
    if (typeof height === "number" && !Number.isNaN(height)) filter["size.height"] = height;

    const userId = req.user ? String(req.user.id) : undefined;

    if (userId) {
      if (req.user?.role === "superAdmin") {
        const assignee = req.query?.ownerUserId ? String(req.query.ownerUserId).trim() : "";
        if (assignee && Types.ObjectId.isValid(assignee)) {
          // audit: tiles assigned to this user (new) OR legacy owner-based tiles
          filter.$or = [
            { visibilityMode: "particular", assignedUserIds: assignee },
            { ownerUserId: assignee },
          ];
        }
      } else {
        // Non-superAdmin should never see inactive tiles
        filter.isActive = true;
        // Admin / User: global tiles + (particular assigned to them) + their own legacy uploads.
        filter.$or = [
          // global (new + legacy)
          { visibilityMode: "default" },
          { visibilityMode: { $exists: false }, ownerUserId: null },
          { ownerUserId: null },
          { visibilityMode: "particular", assignedUserIds: userId },
          { ownerUserId: userId }, // legacy
        ];
      }
    }

    const items = await VisualizerTileAsset.find(filter).sort({ createdAt: -1 }).lean();
    return res.json(
      items.map((item) => ({
        ...item,
        // Backward-compatible response for older records created before schema fields existed
        visibilityMode: (item as any).visibilityMode ?? (item.ownerUserId ? "particular" : "default"),
        assignedUserIds:
          Array.isArray((item as any).assignedUserIds)
            ? (item as any).assignedUserIds
            : item.ownerUserId
              ? [item.ownerUserId]
              : [],
        id: String(item._id),
        canDelete:
          req.user?.role === "superAdmin" ||
          (!!item.ownerUserId && userId && item.ownerUserId === userId),
      }))
    );
  } catch (err) {
    console.error("List visualizer tiles error:", err);
    return res.status(500).json({ error: "Failed to list visualizer tiles" });
  }
};

/**
 * GET /api/rooms/tiles/:id
 */
export const getVisualizerTileById = async (req: AuthRequest, res: Response) => {
  try {
    const tile = await VisualizerTileAsset.findById(req.params.id).lean();
    if (!tile) return res.status(404).json({ error: "Visualizer tile not found" });

    const userId = req.user ? String(req.user.id) : undefined;
    if (req.user?.role !== "superAdmin") {
      const mode = (tile as any).visibilityMode || ((tile as any).ownerUserId ? "particular" : "default");
      const assigned = Array.isArray((tile as any).assignedUserIds) ? (tile as any).assignedUserIds : [];
      const isAllowed =
        mode === "default" ||
        (userId && (assigned.includes(userId) || ((tile as any).ownerUserId && (tile as any).ownerUserId === userId)));
      if (!isAllowed) return res.status(404).json({ error: "Visualizer tile not found" });
    }

    const canDelete =
      req.user?.role === "superAdmin" ||
      (!!tile.ownerUserId && userId && tile.ownerUserId === userId);

    return res.json({
      ...tile,
      visibilityMode: (tile as any).visibilityMode ?? (tile.ownerUserId ? "particular" : "default"),
      assignedUserIds: Array.isArray((tile as any).assignedUserIds)
        ? (tile as any).assignedUserIds
        : tile.ownerUserId
          ? [tile.ownerUserId]
          : [],
      id: String(tile._id),
      canDelete,
    });
  } catch (err) {
    console.error("Get visualizer tile error:", err);
    return res.status(500).json({ error: "Failed to get visualizer tile" });
  }
};

/**
 * POST /api/rooms/tiles/upload
 */
export const uploadVisualizerTile = async (req: AuthRequest, res: Response) => {
  try {
    const file = (req as any).file;
    if (!file || !file.buffer) {
      return res.status(400).json({ error: "Tile image is required" });
    }
    const body = req.body || {};
    const category = normalizeCategory(body.category || "general");
    const name = (body.name || "").trim() || sanitizeName(file.originalname);
    const surfaceType = body.surfaceType === "both" ? "both" : body.surfaceType === "wall" ? "wall" : "floor";
    const width = Number(body.width) || 600;
    const height = Number(body.height) || 600;
    const unit = (body.unit || "mm").toString().trim() || "mm";
    const label = body.label ? String(body.label) : `${width} x ${height} ${unit.toUpperCase()}`;

    const upload = await uploadImageToConfiguredCloud(file, DEFAULT_TILE_PREFIX);

    let ownerUserId: string | null = null;
    let visibilityMode: "default" | "particular" = "default";
    let assignedUserIds: string[] = [];
    if (req.user?.role === "superAdmin") {
      // Accept frontend naming: visibilityMode + assignedUserIds
      visibilityMode = parseVisibilityMode(body as Record<string, unknown>);
      // Keep backward compatibility: uploadScope=particular also means particular
      if (parseSuperAdminTileUploadScope(body as Record<string, unknown>) === "particular") {
        visibilityMode = "particular";
      }

      if (visibilityMode === "particular") {
        assignedUserIds = parseAssignedUserIds(body as Record<string, unknown>);
        const valid = assignedUserIds.filter((id) => Types.ObjectId.isValid(id));
        if (valid.length === 0) {
          return res.status(400).json({
            error: "For particular visibilityMode, assignedUserIds must contain at least one valid user id (admin or user).",
          });
        }
        const assignees = await User.find({
          _id: { $in: valid },
          role: { $in: ["admin", "user"] },
        })
          .select("_id")
          .lean();
        if (assignees.length !== valid.length) {
          return res.status(400).json({ error: "All assignedUserIds must be existing admin/user accounts." });
        }
        assignedUserIds = valid;
        // legacy compatibility: set ownerUserId when exactly one assignee
        ownerUserId = assignedUserIds.length === 1 ? assignedUserIds[0] : null;
      } else {
        visibilityMode = "default";
        assignedUserIds = [];
        ownerUserId = null;
      }
    } else if (req.user) {
      ownerUserId = String(req.user.id);
      visibilityMode = "particular";
      assignedUserIds = [ownerUserId];
    }

    const tile = await VisualizerTileAsset.create({
      name,
      key: upload.key,
      url: upload.url,
      category,
      surfaceType,
      finish: body.finish ? String(body.finish) : undefined,
      color: body.color ? String(body.color) : undefined,
      size: { width, height, unit, label },
      visibilityMode,
      assignedUserIds,
      ownerUserId,
      isActive: body.isActive === undefined ? true : Boolean(body.isActive),
    });
    return res.status(201).json(tile);
  } catch (err) {
    console.error("Upload visualizer tile error:", err);
    return res.status(500).json({ error: "Failed to upload visualizer tile" });
  }
};

/**
 * PATCH /api/rooms/tiles/:id
 */
export const updateVisualizerTile = async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const updatePayload: Record<string, unknown> = {};
    if (body.name !== undefined) updatePayload.name = String(body.name).trim();
    if (body.category !== undefined) updatePayload.category = normalizeCategory(String(body.category));
    if (body.surfaceType !== undefined) updatePayload.surfaceType = body.surfaceType === "both" ? "both" : body.surfaceType === "wall" ? "wall" : "floor";
    if (body.finish !== undefined) updatePayload.finish = String(body.finish);
    if (body.color !== undefined) updatePayload.color = String(body.color);
    if (body.isActive !== undefined) updatePayload.isActive = Boolean(body.isActive);
    if (body.width !== undefined || body.height !== undefined || body.unit !== undefined || body.label !== undefined) {
      const current = await VisualizerTileAsset.findById(req.params.id);
      if (!current) return res.status(404).json({ error: "Visualizer tile not found" });
      updatePayload.size = {
        width: body.width !== undefined ? Number(body.width) : current.size.width,
        height: body.height !== undefined ? Number(body.height) : current.size.height,
        unit: body.unit !== undefined ? String(body.unit) : current.size.unit,
        label: body.label !== undefined ? String(body.label) : current.size.label,
      };
    }

    const updated = await VisualizerTileAsset.findByIdAndUpdate(req.params.id, updatePayload, {
      new: true,
      runValidators: true,
    });
    if (!updated) return res.status(404).json({ error: "Visualizer tile not found" });
    return res.json(updated);
  } catch (err) {
    console.error("Update visualizer tile error:", err);
    return res.status(500).json({ error: "Failed to update visualizer tile" });
  }
};

/**
 * DELETE /api/rooms/tiles/:id
 */
export const deleteVisualizerTile = async (req: Request, res: Response) => {
  try {
    const tile = await VisualizerTileAsset.findById(req.params.id);
    if (!tile) return res.status(404).json({ error: "Visualizer tile not found" });

    const authReq = req as AuthRequest;
    const userId = authReq.user ? String(authReq.user.id) : undefined;
    const isSuperAdmin = authReq.user?.role === "superAdmin";
    if (!isSuperAdmin && (!tile.ownerUserId || tile.ownerUserId !== userId)) {
      return res.status(403).json({ error: "You do not have permission to delete this tile" });
    }

    await deleteFromConfiguredCloud(tile.key, DEFAULT_TILE_PREFIX);
    await VisualizerTileAsset.deleteOne({ _id: tile._id });
    return res.json({ message: "Visualizer tile deleted" });
  } catch (err) {
    console.error("Delete visualizer tile error:", err);
    return res.status(500).json({ error: "Failed to delete visualizer tile" });
  }
};

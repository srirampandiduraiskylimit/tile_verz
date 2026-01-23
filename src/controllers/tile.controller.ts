import { Request, Response } from "express";
import { Types } from "mongoose";
import Tile from "../models/Tile";
import Scene from "../models/Scene";
import AppliedDesign from "../models/AppliedDesign";
import AppliedImage from "../models/AppliedImage";
import { AuthRequest } from "../types/express";

export const createTile = async (req: AuthRequest, res: Response) => {
  try {
    // Auth check
    if (!req.user) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    // Only albedo image is expected
    const file = req.file as any;
    if (!file) {
      return res.status(400).json({ error: "Tile image (albedo) is required" });
    }

    // Create Tile record with only the image
    const tile = await Tile.create({
      texture: {
        tile: {
          url: file.location,
          key: file.key
        }
      },
      createdBy: new Types.ObjectId(req.user.id)
    });

    res.status(201).json(tile);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Tile upload failed" });
  }
};

export const createScene = async (req: AuthRequest, res: Response) => {
  const { name, category, pixelsPerMeter } = req.body;
  const files = req.files as any;

  const scene = await Scene.create({
    name,
    category,
    images: {
      view2D: files.view2D?.[0],
      view3D: files.view3D?.[0],
      panorama360: files.panorama360?.[0]
    },
    scaleReference: {
      pixelsPerMeter: Number(pixelsPerMeter)
    }
  });

  res.status(201).json(scene);
};

export const applyTile = async (req: any, res: Response) => {
  try {
    const { tileId, sceneId, groutSize, groutColor, resultImageUrl, resultImageKey } = req.body;

    if (!req.user || !req.subscription) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    // Create applied design
    const applied = await AppliedDesign.create({
      tile: new Types.ObjectId(tileId),
      scene: new Types.ObjectId(sceneId),
      groutSize,
      groutColor,
      resultImage: {
        url: resultImageUrl,
        key: resultImageKey
      },
      createdBy: new Types.ObjectId(req.user.id)
    });

    // Increment applied count in subscription
    req.subscription.appliedCount += 1;
    await req.subscription.save();

    res.status(201).json(applied);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Tile apply failed" });
  }
};

export const saveAppliedImage = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const { tileId, roomType, roomId } = req.body;
    const files = req.files as { [key: string]: Express.MulterS3.File[] };

    if (!files?.sd && !files?.hd && !files?.pdf) {
      return res.status(400).json({ error: "No files uploaded" });
    }

    const applied = await AppliedImage.create({
      user: new Types.ObjectId(req?.user?.id),
      tile: new Types.ObjectId(tileId),
      roomType,
      roomId: new Types.ObjectId(roomId),

      outputs: {
        sd: files.sd?.[0]
          ? {
              url: files.sd[0].location,
              key: files.sd[0].key,
              format: files.sd[0].mimetype
            }
          : undefined,

        hd: files.hd?.[0]
          ? {
              url: files.hd[0].location,
              key: files.hd[0].key,
              format: files.hd[0].mimetype
            }
          : undefined,

        pdf: files.pdf?.[0]
          ? {
              url: files.pdf[0].location,
              key: files.pdf[0].key,
              format: files.pdf[0].mimetype
            }
          : undefined
      }
    });

    res.status(201).json(applied);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to save applied image" });
  }
};
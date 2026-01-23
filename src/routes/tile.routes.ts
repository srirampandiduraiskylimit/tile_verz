import { Router } from "express";
import {upload} from "../middleware/upload";
import {
  createTile,
  createScene,
  applyTile
} from "../controllers/tile.controller";
import { Request } from "express";
import { checkSubscription } from "../middleware/checkSubscription";
import AppliedImage from "../models/AppliedImage";
const router = Router();

/**
 * =========================
 * TILE UPLOAD (ADMIN)
 * =========================
 * POST /tiles
 */
// Upload **only albedo image**
router.post(
  "/upload",
  upload.single("tile"), // only expect one file named "tile"
  (req, res) => createTile(req as Request, res)
);


/**
 * =========================
 * SCENE CREATE (ROOM MOCKUP)
 * =========================
 * POST /tiles/scenes
 */
router.post(
  "/scenes",
  upload.fields([
    { name: "view2D", maxCount: 1 },
    { name: "view3D", maxCount: 1 },
    { name: "panorama360", maxCount: 1 }
  ]),
  createScene
);

/**
 * =========================
 * APPLY TILE TO SCENE
 * =========================
 * POST /tiles/apply
 */
router.post(
  "/apply",
  checkSubscription,
  (req, res) => applyTile(req as Request, res)
);

router.get("/:id/download/:type", async (req, res) => {
  const doc = await AppliedImage.findById(req.params.id);
  if (!doc) return res.status(404).json({ error: "Not found" });

  const file = doc.outputs[req.params.type as "sd" | "hd" | "pdf"];
  if (!file) return res.status(404).json({ error: "File not found" });

  res.redirect(file.url); // S3 direct download
});

export default router;

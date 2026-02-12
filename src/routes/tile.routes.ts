import { Router } from "express";
import { upload } from "../middleware/upload";
import {
  createTile,
  createScene,
  applyTile
} from "../controllers/tile.controller";
import { Request } from "express";
import { authenticate } from "../middleware/auth";
import { checkSubscription } from "../middleware/checkSubscription";
import AppliedImage from "../models/AppliedImage";
import Tile from "../models/Tile";
import { CrudController } from "../controllers/crud.controller";

const router = Router();
const crud = new CrudController(Tile);

/**
 * =========================
 * STANDARD CRUD OPERATIONS
 * =========================
 */
// GET /tiles - Get all tiles with optional filtering and pagination
router.get("/", crud.getAll);

// GET /tiles/:id - Get single tile by ID
router.get("/:id", crud.getById);

// PUT /tiles/:id - Update tile by ID
router.put("/:id", crud.update);

// DELETE /tiles/:id - Delete tile by ID
router.delete("/:id", crud.delete);

/**
 * =========================
 * TILE UPLOAD (ADMIN)
 * =========================
 * POST /tiles/upload
 */
// Upload **only albedo image** - token required
router.post(
  "/upload",
  authenticate,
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
  authenticate,
  upload.fields([
    { name: "view2D", maxCount: 1 },
    { name: "view3D", maxCount: 1 },
    { name: "panorama360", maxCount: 1 }
  ]),
  createScene
);

/**
 * =========================
 * APPLY TILE TO SCENE - token required, subscription check
 * =========================
 * POST /tiles/apply
 */
router.post(
  "/apply",
  authenticate,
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

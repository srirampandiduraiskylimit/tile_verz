import { Router } from "express";
import { saveAppliedImage } from "../controllers/tile.controller";
import { uploadApplied } from "../middleware/upload";
import { Request } from "express";

const router = Router();

/**
 * Save applied tile output (SD / HD / PDF)
 */
router.post(
  "/save",
  uploadApplied.fields([
    { name: "sd", maxCount: 1 },
    { name: "hd", maxCount: 1 },
    { name: "pdf", maxCount: 1 }
  ]),
  (req, res) => saveAppliedImage(req as Request, res)
);

export default router;

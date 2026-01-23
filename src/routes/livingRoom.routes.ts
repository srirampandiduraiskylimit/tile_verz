import { Router } from "express";
import LivingRoom from "../models/LivingRoom";

const router = Router();

/**
 * Create Living Room
 */
router.post("/", async (req, res) => {
  try {
    const room = await LivingRoom.create(req.body);
    res.status(201).json(room);
  } catch (err) {
    res.status(500).json({ error: "Living room creation failed" });
  }
});

/**
 * Get all Living Rooms
 */
router.get("/", async (_req, res) => {
    const { type } = _req.query;

const filter: any = {};

if (type) {
  filter[`images.${type}`] = { $exists: true };
}

  res.json(await LivingRoom.find(filter));
});

/**
 * Get single Living Room
 */
router.get("/:id", async (req, res) => {
  res.json(await LivingRoom.findById(req.params.id));
});

export default router;

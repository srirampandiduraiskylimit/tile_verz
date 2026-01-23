import { Router } from "express";
import Bedroom from "../models/BedRoom";

const router = Router();

router.post("/", async (req, res) => {
  try {
    res.status(201).json(await Bedroom.create(req.body));
  } catch {
    res.status(500).json({ error: "Bedroom creation failed" });
  }
});

router.get("/", async (_req, res) => {
    const { type } = _req.query;

const filter: any = {};

if (type) {
  filter[`images.${type}`] = { $exists: true };
}

  res.json(await Bedroom.find(filter));
});

router.get("/:id", async (req, res) => {
  res.json(await Bedroom.findById(req.params.id));
});

export default router;

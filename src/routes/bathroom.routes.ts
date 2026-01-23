import { Router } from "express";
import Bathroom from "../models/Bathroom";

const router = Router();

router.post("/", async (req, res) => {
  try {
    res.status(201).json(await Bathroom.create(req.body));
  } catch {
    res.status(500).json({ error: "Bathroom creation failed" });
  }
});

router.get("/", async (_req, res) => {
    const { type } = _req.query;

const filter: any = {};

if (type) {
  filter[`images.${type}`] = { $exists: true };
}

  res.json(await Bathroom.find(filter));
});

router.get("/:id", async (req, res) => {
  res.json(await Bathroom.findById(req.params.id));
});

export default router;

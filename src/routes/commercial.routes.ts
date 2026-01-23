import { Router } from "express";
import Commercial from "../models/Commercial";

const router = Router();

router.post("/", async (req, res) => {
  try {
    res.status(201).json(await Commercial.create(req.body));
  } catch {
    res.status(500).json({ error: "Commercial creation failed" });
  }
});

router.get("/", async (_req, res) => {
    const { type } = _req.query;

const filter: any = {};

if (type) {
  filter[`images.${type}`] = { $exists: true };
}

  res.json(await Commercial.find(filter));
});

router.get("/:id", async (req, res) => {
  res.json(await Commercial.findById(req.params.id));
});

export default router;

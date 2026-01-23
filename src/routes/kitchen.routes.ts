import { Router } from "express";
import Kitchen from "../models/Kitchen";

const router = Router();

router.post("/", async (req, res) => {
  try {
    res.status(201).json(await Kitchen.create(req.body));
  } catch {
    res.status(500).json({ error: "Kitchen creation failed" });
  }
});

router.get("/", async (_req, res) => {
    const { type } = _req.query;

const filter: any = {};

if (type) {
  filter[`images.${type}`] = { $exists: true };
}

  res.json(await Kitchen.find(filter));
});

router.get("/:id", async (req, res) => {
  res.json(await Kitchen.findById(req.params.id));
});

export default router;

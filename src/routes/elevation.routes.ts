import { Router } from "express";
import Elevation from "../models/Elevation";

const router = Router();

router.post("/", async (req, res) => {
  const data = await Elevation.create(req.body);
  res.status(201).json(data);
});

router.get("/", async (_req, res) => {
    const { type } = _req.query;

const filter: any = {};

if (type) {
  filter[`images.${type}`] = { $exists: true };
}

  res.json(await Elevation.find(filter));
});

export default router;

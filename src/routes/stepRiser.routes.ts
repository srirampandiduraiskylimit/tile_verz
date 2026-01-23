import { Router } from "express";
import StepRiser from "../models/StepRiser";

const router = Router();

router.post("/", async (req, res) => {
  res.status(201).json(await StepRiser.create(req.body));
});

router.get("/", async (_req, res) => {
    const { type } = _req.query;

const filter: any = {};

if (type) {
  filter[`images.${type}`] = { $exists: true };
}

  res.json(await StepRiser.find(filter));
});

export default router;

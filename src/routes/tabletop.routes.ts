import { Router } from "express";
import TableTop from "../models/TableTop";

const router = Router();

router.post("/", async (req, res) => {
  res.status(201).json(await TableTop.create(req.body));
});

router.get("/", async (_req, res) => {
    const { type } = _req.query;

const filter: any = {};

if (type) {
  filter[`images.${type}`] = { $exists: true };
}

  res.json(await TableTop.find(filter));
});

export default router;

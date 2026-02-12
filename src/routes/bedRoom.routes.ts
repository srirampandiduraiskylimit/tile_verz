import { Router } from "express";
import Bedroom from "../models/BedRoom";
import { CrudController } from "../controllers/crud.controller";

const router = Router();
const crud = new CrudController(Bedroom);

// GET /bed-rooms - Get all bedrooms with optional filtering and pagination
router.get("/", crud.getAll);

// GET /bed-rooms/:id - Get single bedroom by ID
router.get("/:id", crud.getById);

// POST /bed-rooms - Create new bedroom
router.post("/", crud.create);

// PUT /bed-rooms/:id - Update bedroom by ID
router.put("/:id", crud.update);

// DELETE /bed-rooms/:id - Delete bedroom by ID
router.delete("/:id", crud.delete);

export default router;

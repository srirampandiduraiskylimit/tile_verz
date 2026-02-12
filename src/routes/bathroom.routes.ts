import { Router } from "express";
import Bathroom from "../models/Bathroom";
import { CrudController } from "../controllers/crud.controller";

const router = Router();
const crud = new CrudController(Bathroom);

// GET /bathrooms - Get all bathrooms with optional filtering and pagination
router.get("/", crud.getAll);

// GET /bathrooms/:id - Get single bathroom by ID
router.get("/:id", crud.getById);

// POST /bathrooms - Create new bathroom
router.post("/", crud.create);

// PUT /bathrooms/:id - Update bathroom by ID
router.put("/:id", crud.update);

// DELETE /bathrooms/:id - Delete bathroom by ID
router.delete("/:id", crud.delete);

export default router;

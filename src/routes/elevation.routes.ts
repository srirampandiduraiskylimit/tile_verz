import { Router } from "express";
import Elevation from "../models/Elevation";
import { CrudController } from "../controllers/crud.controller";

const router = Router();
const crud = new CrudController(Elevation);

// GET /elevations - Get all elevations with optional filtering and pagination
router.get("/", crud.getAll);

// GET /elevations/:id - Get single elevation by ID
router.get("/:id", crud.getById);

// POST /elevations - Create new elevation
router.post("/", crud.create);

// PUT /elevations/:id - Update elevation by ID
router.put("/:id", crud.update);

// DELETE /elevations/:id - Delete elevation by ID
router.delete("/:id", crud.delete);

export default router;

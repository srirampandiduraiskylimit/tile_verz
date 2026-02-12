import { Router } from "express";
import StepRiser from "../models/StepRiser";
import { CrudController } from "../controllers/crud.controller";

const router = Router();
const crud = new CrudController(StepRiser);

// GET /step-risers - Get all step risers with optional filtering and pagination
router.get("/", crud.getAll);

// GET /step-risers/:id - Get single step riser by ID
router.get("/:id", crud.getById);

// POST /step-risers - Create new step riser
router.post("/", crud.create);

// PUT /step-risers/:id - Update step riser by ID
router.put("/:id", crud.update);

// DELETE /step-risers/:id - Delete step riser by ID
router.delete("/:id", crud.delete);

export default router;

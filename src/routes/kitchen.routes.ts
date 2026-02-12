import { Router } from "express";
import Kitchen from "../models/Kitchen";
import { CrudController } from "../controllers/crud.controller";

const router = Router();
const crud = new CrudController(Kitchen);

// GET /kitchens - Get all kitchens with optional filtering and pagination
router.get("/", crud.getAll);

// GET /kitchens/:id - Get single kitchen by ID
router.get("/:id", crud.getById);

// POST /kitchens - Create new kitchen
router.post("/", crud.create);

// PUT /kitchens/:id - Update kitchen by ID
router.put("/:id", crud.update);

// DELETE /kitchens/:id - Delete kitchen by ID
router.delete("/:id", crud.delete);

export default router;

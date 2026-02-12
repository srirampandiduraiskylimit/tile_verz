import { Router } from "express";
import LivingRoom from "../models/LivingRoom";
import { CrudController } from "../controllers/crud.controller";

const router = Router();
const crud = new CrudController(LivingRoom);

// GET /living-rooms - Get all living rooms with optional filtering and pagination
router.get("/", crud.getAll);

// GET /living-rooms/:id - Get single living room by ID
router.get("/:id", crud.getById);

// POST /living-rooms - Create new living room
router.post("/", crud.create);

// PUT /living-rooms/:id - Update living room by ID
router.put("/:id", crud.update);

// DELETE /living-rooms/:id - Delete living room by ID
router.delete("/:id", crud.delete);

export default router;

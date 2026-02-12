import { Router } from "express";
import TableTop from "../models/TableTop";
import { CrudController } from "../controllers/crud.controller";

const router = Router();
const crud = new CrudController(TableTop);

// GET /tabletops - Get all tabletops with optional filtering and pagination
router.get("/", crud.getAll);

// GET /tabletops/:id - Get single tabletop by ID
router.get("/:id", crud.getById);

// POST /tabletops - Create new tabletop
router.post("/", crud.create);

// PUT /tabletops/:id - Update tabletop by ID
router.put("/:id", crud.update);

// DELETE /tabletops/:id - Delete tabletop by ID
router.delete("/:id", crud.delete);

export default router;

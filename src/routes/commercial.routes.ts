import { Router } from "express";
import Commercial from "../models/Commercial";
import { CrudController } from "../controllers/crud.controller";

const router = Router();
const crud = new CrudController(Commercial);

// GET /commercial - Get all commercial spaces with optional filtering and pagination
router.get("/", crud.getAll);

// GET /commercial/:id - Get single commercial space by ID
router.get("/:id", crud.getById);

// POST /commercial - Create new commercial space
router.post("/", crud.create);

// PUT /commercial/:id - Update commercial space by ID
router.put("/:id", crud.update);

// DELETE /commercial/:id - Delete commercial space by ID
router.delete("/:id", crud.delete);

export default router;

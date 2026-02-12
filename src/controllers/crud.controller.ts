import { Response } from "express";
import { Model, Document } from "mongoose";
import { AuthRequest } from "../types/express";

/**
 * Dynamic CRUD Controller Factory
 * Creates standard CRUD operations for any Mongoose model
 */
export class CrudController<T extends Document> {
  constructor(private model: Model<T>) {}

  /**
   * GET / - Get all items with optional filtering
   */
  getAll = async (req: AuthRequest, res: Response) => {
    try {
      const { type, page = 1, limit = 50, ...filters } = req.query;
      
      // Build filter object
      const filter: any = { ...filters };
      
      // Special handling for image type filter
      if (type) {
        filter[`images.${type}`] = { $exists: true };
      }

      // Pagination
      const skip = (Number(page) - 1) * Number(limit);
      const limitNum = Number(limit);

      const [items, total] = await Promise.all([
        this.model.find(filter).skip(skip).limit(limitNum).sort({ createdAt: -1 }),
        this.model.countDocuments(filter)
      ]);

      res.json({
        items,
        pagination: {
          page: Number(page),
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum)
        }
      });
    } catch (error: any) {
      console.error(`Error fetching ${this.model.modelName}:`, error);
      res.status(500).json({ error: `Failed to fetch ${this.model.modelName}` });
    }
  };

  /**
   * GET /:id - Get single item by ID
   */
  getById = async (req: AuthRequest, res: Response) => {
    try {
      const item = await this.model.findById(req.params.id);
      
      if (!item) {
        return res.status(404).json({ error: `${this.model.modelName} not found` });
      }

      res.json(item);
    } catch (error: any) {
      console.error(`Error fetching ${this.model.modelName}:`, error);
      res.status(500).json({ error: `Failed to fetch ${this.model.modelName}` });
    }
  };

  /**
   * POST / - Create new item
   */
  create = async (req: AuthRequest, res: Response) => {
    try {
      const item = await this.model.create(req.body);
      res.status(201).json(item);
    } catch (error: any) {
      console.error(`Error creating ${this.model.modelName}:`, error);
      res.status(500).json({ 
        error: `Failed to create ${this.model.modelName}`,
        details: error.message 
      });
    }
  };

  /**
   * PUT /:id - Update item by ID
   */
  update = async (req: AuthRequest, res: Response) => {
    try {
      const item = await this.model.findByIdAndUpdate(
        req.params.id,
        req.body,
        { new: true, runValidators: true }
      );

      if (!item) {
        return res.status(404).json({ error: `${this.model.modelName} not found` });
      }

      res.json(item);
    } catch (error: any) {
      console.error(`Error updating ${this.model.modelName}:`, error);
      res.status(500).json({ 
        error: `Failed to update ${this.model.modelName}`,
        details: error.message 
      });
    }
  };

  /**
   * DELETE /:id - Delete item by ID
   */
  delete = async (req: AuthRequest, res: Response) => {
    try {
      const item = await this.model.findByIdAndDelete(req.params.id);

      if (!item) {
        return res.status(404).json({ error: `${this.model.modelName} not found` });
      }

      res.json({ message: `${this.model.modelName} deleted successfully` });
    } catch (error: any) {
      console.error(`Error deleting ${this.model.modelName}:`, error);
      res.status(500).json({ error: `Failed to delete ${this.model.modelName}` });
    }
  };
}

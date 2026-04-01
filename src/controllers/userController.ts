import type { Request, Response } from "express";
import { pool } from "../db.js";

const userAddController = async (req: Request, res: Response) => {
  try {
    const { name, email, password } = req.body;

    if (!email) {
      return res.status(400).json({ message: "Title is required" });
    }

    const query = `
      INSERT INTO users (name, email, password)
      VALUES ($1, $2, $3)
      RETURNING *
    `;

    const values = [name, password, email];

    const result = await pool.query(query, values);

    return res.status(201).json({
      message: "Movie added successfully",
      movie: result.rows,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};

export default userAddController;

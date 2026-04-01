import type { Request, Response } from "express";
import { pool } from "../db.js";

const interactionController = async (req: Request, res: Response) => {
  try {
    // view/like/dislike/search
    const { userId, movieId, type, query } = req.body;
    console.log(userId, movieId, type, query);
    // ---- Basic validation ----
    if (!userId || !type) {
      return res.status(400).json({
        message: "userId and type are required",
      });
    }

    // SEARCH must NOT have movieId
    if (type === "SEARCH" && movieId) {
      return res.status(400).json({
        message: "SEARCH interaction cannot have movieId",
      });
    }

    // VIEW / LIKE / DISLIKE must have movieId
    if (type !== "SEARCH" && !movieId) {
      return res.status(400).json({
        message: `${type} interaction requires movieId`,
      });
    }

    const sql = `
  INSERT INTO user_movie_interactions
  ("userId", "movieId", "type", "query")
  VALUES ($1, $2, $3, $4)
  RETURNING *
`;

    const values = [userId, movieId || null, type, query || null];

    const result = await pool.query(sql, values);

    return res.status(201).json({
      message: "Interaction logged",
      interaction: result.rows[0],
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

export default interactionController;

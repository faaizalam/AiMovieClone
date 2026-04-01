import type { Request, Response } from "express";
import { searchSimilarMovies } from "../utils/chromadb.js";
import { pool } from "../db.js";

const movieSearchController = async (req: Request, res: Response) => {
  try {
    const { query, limit = 10 } = req.query;

    if (!query || typeof query !== "string") {
      return res.status(400).json({ message: "Query parameter is required" });
    }

    const nResults = Math.min(parseInt(limit as string) || 10, 50);

    // Search for similar movies using ChromaDB
    const chromaResults = await searchSimilarMovies(query, nResults);

    if (!chromaResults) {
      return res.status(200).json({
        message: "No similar movies found",
        movies: [],
      });
    }

    // Get movie IDs from ChromaDB results
    const movieIds = chromaResults.movies;

    if (movieIds.length === 0) {
      return res.status(200).json({
        message: "No similar movies found",
        movies: [],
      });
    }

    // Fetch full movie details from PostgreSQL
    const placeholders = movieIds.map((_, i) => `$${i + 1}`).join(",");
    const dbQuery = `
      SELECT * FROM movies
      WHERE id IN (${placeholders})
    `;

    const result = await pool.query(dbQuery, movieIds);

    // Merge ChromaDB scores with database results
    const moviesWithScores = result.rows.map((movie) => {
      const index = movieIds.indexOf(movie.id.toString());
      return {
        ...movie,
        similarity_score: chromaResults.movies[index]?.distance || 0,
        metadata: chromaResults.movies[index]?.metadata || {},
      };
    });

    // Sort by similarity score (lower distance = more similar)
    moviesWithScores.sort((a, b) => a.similarity_score - b.similarity_score);

    return res.status(200).json({
      message: "Similar movies found",
      query,
      count: moviesWithScores.length,
      movies: moviesWithScores,
    });
  } catch (error) {
    console.error("Error searching movies:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

export default movieSearchController;

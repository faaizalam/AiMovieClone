import type { Request, Response } from "express";
import { pool } from "../db.js";
import {
  addMovieEmbedding,
  searchSimilarMovies,
  updateMovieEmbedding,
  type SimilarMovie,
} from "../utils/chromadb.js";

const movieAddController = async (req: Request, res: Response) => {
  try {
    const { title, language, poster_url, category, description } = req.body;
    if (!title) {
      return res.status(400).json({ message: "Title is required" });
    }
    const query = `
      INSERT INTO movies (title, language, poster_url, category, description)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;
    const values = [
      title,
      language || null,
      poster_url || null,
      category || null,
      description || null,
    ];
    const result = await pool.query(query, values);
    const movie = result.rows[0];
    // Generate and store embedding asynchronously
    // Don't block the response on embedding generation
    addMovieEmbedding(
      movie.id.toString(),
      movie.title,
      movie.category,
      movie.description,
    ).catch((error) => {
      console.error("Failed to generate embedding for movie:", movie.id, error);
      // Log but don't fail the request
    });
    return res.status(201).json({
      message: "Movie added successfully",
      movie: result.rows,
    });
  } catch (error) {
    console.error("Error adding movie:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

const watchSuggestedmovies = async (req: Request, res: Response) => {
  try {
    const { userId } = req.body;

    if (!userId) {
      return res.status(400).json({ message: "userId is required" });
    }

    // 1. Get user's recent interactions (watch history, searches, likes)
    const userInteractions = await pool.query(
      `SELECT * FROM user_movie_interactions
       WHERE "userId" = $1
       ORDER BY "createdAt " DESC
       LIMIT 10`,
      [userId],
    );

    if (userInteractions.rows.length === 0) {
      return res.status(200).json({
        message: "No watch history found",
        suggestions: [],
      });
    }

    // 2. Find similar movies for each interaction in parallel
    const searchResults = await Promise.all(
      userInteractions.rows.map((interaction) =>
        searchSimilarMovies(interaction.query, 3),
      ),
    );

    console.log(searchResults, "seach");

    // 3. Aggregate and deduplicate: use Map to keep best score per movie
    const movieScoreMap = new Map<string, SimilarMovie>();

    for (const result of searchResults) {
      for (const movie of result.movies) {
        const existing = movieScoreMap.get(movie.id);
        // Keep the one with lower distance (more similar)
        if (!existing || movie.distance < existing.distance) {
          movieScoreMap.set(movie.id, movie);
        }
      }
    }

    // 4. Get IDs of movies user already interacted with (to exclude)
    const watchedMovieIds = new Set(
      userInteractions.rows
        .filter((r) => r.movieId)
        .map((r) => r.movieId.toString()),
    );

    // 5. Filter out already watched and sort by similarity
    const rankedSuggestions = Array.from(movieScoreMap.values())
      .filter((movie) => !watchedMovieIds.has(movie.id))
      .sort((a, b) => a.distance - b.distance);

    // 6. Get full movie details from database
    const movieIds = rankedSuggestions.map((m) => m.id);

    if (movieIds.length === 0) {
      return res.status(200).json({
        message: "No new suggestions available",
        suggestions: [],
      });
    }

    const placeholders = movieIds.map((_, i) => `$${i + 1}`).join(",");
    const dbResult = await pool.query(
      `SELECT * FROM movies WHERE id IN (${placeholders})`,
      movieIds,
    );

    // 7. Merge DB data with similarity scores, maintaining rank order
    const suggestions = movieIds
      .map((id) => {
        const dbMovie = dbResult.rows.find((r) => r.id.toString() === id);
        const chromaMovie = movieScoreMap.get(id);
        if (!dbMovie) return null;

        return {
          ...dbMovie,
          similarityScore: chromaMovie
            ? (1 - chromaMovie.distance).toFixed(3)
            : 0,
        };
      })
      .filter(Boolean);

    return res.status(200).json({
      message: "Suggestions fetched successfully",
      count: suggestions.length,
      suggestions,
    });
  } catch (error) {
    console.error("Error fetching suggestions:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

const updateMovie = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { title, category, description } = req.body;

    if (!id || !title || !category || !description) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const result = await pool.query(
      `UPDATE movies SET title=$1, category=$2, description=$3 WHERE id=$4 RETURNING *`,
      [title, category, description, id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Movie not found" });
    }

    // Update the embedding in ChromaDB
    await updateMovieEmbedding(id, title, category, description);

    return res.status(200).json({
      message: "Movie updated successfully",
      movie: result.rows[0],
    });
  } catch (error) {
    console.error("Error updating movie:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

export { watchSuggestedmovies, movieAddController, updateMovie };

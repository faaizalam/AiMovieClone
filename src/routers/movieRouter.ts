import express from "express";

import movieSearchController from "../controllers/movieSearchController.js";
import {
  movieAddController,
  updateMovie,
  watchSuggestedmovies,
} from "../controllers/movieController.js";
const movieRouter = express.Router();

movieRouter.post("/add/movie", movieAddController);
movieRouter.get("/search", movieSearchController);
movieRouter.get("/watchMovies", watchSuggestedmovies);
movieRouter.put("/update/:id", updateMovie);

export default movieRouter;

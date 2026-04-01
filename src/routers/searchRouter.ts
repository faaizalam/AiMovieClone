import express from "express";
import movieSearchController from "../controllers/movieSearchController.js";

const searchRouter = express.Router();

searchRouter.post("/movie/search", movieSearchController);

export default searchRouter;

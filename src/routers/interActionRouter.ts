import express from "express";
import interactionAddController from "../controllers/interactionController.js";

const interactionRouter = express.Router();

interactionRouter.post("/add/interaction", interactionAddController);

export default interactionRouter;

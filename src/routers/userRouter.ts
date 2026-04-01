import express from "express";
import userAddController from "../controllers/userController.js";

const userRouter = express.Router();

userRouter.post("/add/user", userAddController);

export default userRouter;

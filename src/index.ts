import express from "express";
import movieRouter from "./routers/movieRouter.js";
import userRouter from "./routers/userRouter.js";
import interactionRouter from "./routers/interActionRouter.js";
import searchRouter from "./routers/searchRouter.js";

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/", movieRouter);
app.use("/", userRouter);
app.use("/", interactionRouter);
app.use("/", searchRouter);
// app.use(userRouter);
app.listen(5000, () => {
  console.log(`http://localhost:5000`);
});

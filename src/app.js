import express from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";

import { errorHandler } from "./middleware/errorHandler.js";

import authRouter from "./routes/auth.js";
import usersRouter from "./routes/users.js";
import postsRouter from "./routes/posts.js";
import adminRouter from "./routes/admin.js";

const app = express();

app.use(helmet());

app.use(
    express.json({
        limit: "10kb",
    }),
);

app.use(cookieParser());

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        error: "Too many login attempts. Try again later",
    },
});

app.get("/", (_, res) => {
    res.json({
        message: "Blog API is running",
    });
});

app.use("/auth/login", loginLimiter);
app.use("/auth", authRouter);

app.use("/api/users", usersRouter);
app.use("/api/posts", postsRouter);
app.use("/admin", adminRouter);

app.use(errorHandler);

export default app;

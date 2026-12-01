import { Router } from "express";
import Joi from "joi";
import bcrypt from "bcrypt";

import { prisma } from "../config/index.js";
import { validate } from "../middleware/validate.js";
import { authenticate } from "../middleware/auth.js";

import {
    generateAccessToken,
    generateRefreshToken,
    verifyRefreshToken,
} from "../utils/jwt.js";

const router = Router();

const registerSchema = Joi.object({
    email: Joi.string().email().lowercase().required(),
    name: Joi.string().min(2).required(),
    password: Joi.string().min(8).required(),
});

const loginSchema = Joi.object({
    email: Joi.string().email().lowercase().required(),
    password: Joi.string().required(),
});

const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/auth",
    maxAge: 7 * 24 * 60 * 60 * 1000,
};

router.post("/register", validate(registerSchema), async (req, res) => {
    const { email, name, password } = req.body;

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
        data: {
            email,
            name,
            password: hashedPassword,
            role: "USER",
        },
        select: {
            id: true,
            email: true,
            name: true,
            role: true,
            createdAt: true,
        },
    });

    res.status(201).json({
        message: "Registration successful",
        user,
    });
});

router.post("/login", validate(loginSchema), async (req, res) => {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({
        where: { email },
    });

    if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({
            error: "Invalid email or password",
        });
    }

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    res.cookie("refreshToken", refreshToken, cookieOptions);

    res.json({
        message: "Login successful",
        accessToken,
        user: {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
        },
    });
});

router.post("/refresh", async (req, res) => {
    const refreshToken = req.cookies?.refreshToken;

    if (!refreshToken) {
        return res.status(401).json({
            error: "Refresh token required",
        });
    }

    try {
        const payload = verifyRefreshToken(refreshToken);

        const user = await prisma.user.findUnique({
            where: {
                id: Number(payload.sub),
            },
        });

        if (!user) {
            res.clearCookie("refreshToken", {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "strict",
                path: "/auth",
            });

            return res.status(401).json({
                error: "User not found",
            });
        }

        const accessToken = generateAccessToken(user);
        const newRefreshToken = generateRefreshToken(user);

        res.cookie("refreshToken", newRefreshToken, cookieOptions);

        res.json({
            accessToken,
        });
    } catch {
        res.clearCookie("refreshToken", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            path: "/auth",
        });

        return res.status(401).json({
            error: "Invalid or expired refresh token",
        });
    }
});

router.post("/logout", (req, res) => {
    res.clearCookie("refreshToken", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/auth",
    });

    res.json({
        message: "Logout successful",
    });
});

router.get("/me", authenticate, async (req, res) => {
    res.json({
        user: req.user,
    });
});

export default router;

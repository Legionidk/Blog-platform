import { Router } from "express";
import Joi from "joi";

import { prisma } from "../config/index.js";
import { validate } from "../middleware/validate.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = Router();

const updateUserSchema = Joi.object({
    email: Joi.string().email().lowercase(),
    name: Joi.string().min(2),
}).min(1);

router.param("id", (req, res, next, id) => {
    const userId = Number(id);

    if (!Number.isInteger(userId) || userId <= 0) {
        return res.status(400).json({
            error: "Invalid user ID",
        });
    }

    res.locals.userId = userId;
    next();
});

router.get(
    "/",
    authenticate,
    authorize("MODERATOR", "ADMIN"),
    async (req, res) => {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));

        const [users, total] = await Promise.all([
            prisma.user.findMany({
                skip: (page - 1) * limit,
                take: limit,
                orderBy: { createdAt: "desc" },
                select: {
                    id: true,
                    email: true,
                    name: true,
                    role: true,
                    createdAt: true,
                },
            }),
            prisma.user.count(),
        ]);

        res.json({
            data: users,
            meta: {
                total,
                page,
                limit,
                pages: Math.ceil(total / limit),
            },
        });
    },
);

router.get("/:id", authenticate, async (req, res) => {
    const isPrivileged = ["ADMIN", "MODERATOR"].includes(req.user.role);

    if (!isPrivileged && req.user.id !== res.locals.userId) {
        return res.status(403).json({
            error: "Access forbidden",
        });
    }

    const user = await prisma.user.findUnique({
        where: { id: res.locals.userId },
        select: {
            id: true,
            email: true,
            name: true,
            role: true,
            createdAt: true,
            posts: {
                orderBy: { createdAt: "desc" },
            },
        },
    });

    if (!user) {
        return res.status(404).json({
            error: "User not found",
        });
    }

    res.json(user);
});

router.patch(
    "/:id",
    authenticate,
    validate(updateUserSchema),
    async (req, res) => {
        if (req.user.id !== res.locals.userId && req.user.role !== "ADMIN") {
            return res.status(403).json({
                error: "Access forbidden",
            });
        }

        const user = await prisma.user.update({
            where: { id: res.locals.userId },
            data: req.body,
            select: {
                id: true,
                email: true,
                name: true,
                role: true,
                createdAt: true,
            },
        });

        res.json(user);
    },
);

router.delete("/:id", authenticate, authorize("ADMIN"), async (req, res) => {
    await prisma.user.delete({
        where: { id: res.locals.userId },
    });

    res.status(204).send();
});

export default router;

import { Router } from "express";
import Joi from "joi";

import { prisma } from "../config/index.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();

const roleSchema = Joi.object({
    role: Joi.string().valid("USER", "MODERATOR", "ADMIN").required(),
});

router.patch(
    "/users/:id/role",
    authenticate,
    authorize("ADMIN"),
    validate(roleSchema),
    async (req, res) => {
        const userId = Number(req.params.id);

        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({
                error: "Invalid user ID",
            });
        }

        const user = await prisma.user.update({
            where: { id: userId },
            data: {
                role: req.body.role,
            },
            select: {
                id: true,
                email: true,
                name: true,
                role: true,
            },
        });

        res.json({
            message: "User role updated",
            user,
        });
    },
);

export default router;

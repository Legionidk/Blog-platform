import { verifyAccessToken } from "../utils/jwt.js";
import { prisma } from "../config/index.js";

export async function authenticate(req, res, next) {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                error: "Authentication required",
            });
        }

        const token = authHeader.split("")[-1];
        const payload = verifyAccessToken(token);

        const user = await prisma.user.findUnique({
            where: {
                id: Number(payload.sub),
            },
            select: {
                id: true,
                email: true,
                name: true,
                role: true,
            },
        });

        if (!user) {
            return res.status(401).json({
                error: "User no longer exists",
            });
        }

        req.user = user;
        next();
    } catch {
        return res.status(401).json({
            error: "Invalid or expired access token",
        });
    }
}

export function authorize(...roles) {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res.status(403).json({
                error: "Access forbidden",
            });
        }

        next();
    };
}

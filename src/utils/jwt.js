import jwt from "jsonwebtoken";

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;

export function generateAccessToken(user) {
    return jwt.sign(
        {
            sub: String(user.id),
            role: user.role,
            type: "access",
        },
        ACCESS_SECRET,
        {
            expiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN || "15m",
        },
    );
}

export function generateRefreshToken(user) {
    return jwt.sign(
        {
            sub: String(user.id),
            type: "refresh",
        },
        REFRESH_SECRET,
        {
            expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || "7d",
        },
    );
}

export function verifyAccessToken(token) {
    const payload = jwt.verify(token, ACCESS_SECRET);

    if (payload.type !== "access") {
        throw new Error("Invalid token type");
    }

    return payload;
}

export function verifyRefreshToken(token) {
    const payload = jwt.verify(token, REFRESH_SECRET);

    if (payload.type !== "refresh") {
        throw new Error("Invalid token type");
    }

    return payload;
}

import { describe, expect, test, jest } from "@jest/globals";

import {
    generateAccessToken,
    verifyAccessToken,
    generateRefreshToken,
    verifyRefreshToken,
} from "../src/utils/jwt.js";

import { validate } from "../src/middleware/validate.js";
import Joi from "joi";

describe("JWT utilities", () => {
    const user = {
        id: 1,
        role: "USER",
    };

    test("Generate and verify access token", () => {
        const token = generateAccessToken(user);
        const payload = verifyAccessToken(token);

        expect(payload.sub).toBe("1");
        expect(payload.role).toBe("USER");
        expect(payload.type).toBe("access");
    });

    test("Generate and verify refresh token", () => {
        const token = generateRefreshToken(user);
        const payload = verifyRefreshToken(token);

        expect(payload.sub).toBe("1");
        expect(payload.type).toBe("refresh");
    });

    test("Access token cannot be verified as refresh token", () => {
        const token = generateAccessToken(user);

        expect(() => verifyRefreshToken(token)).toThrow();
    });
});

describe("Validation middleware", () => {
    test("Validates request body and removes unknown fields", () => {
        const schema = Joi.object({
            name: Joi.string().required(),
        });

        const middleware = validate(schema);

        const req = {
            body: {
                name: "Test",
                unknown: "value",
            },
        };

        const res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn(),
        };

        const next = jest.fn();

        middleware(req, res, next);

        expect(req.body).toEqual({
            name: "Test",
        });

        expect(next).toHaveBeenCalled();
    });

    test("Rejects invalid request body", () => {
        const schema = Joi.object({
            name: Joi.string().required(),
        });

        const middleware = validate(schema);

        const req = {
            body: {},
        };

        const res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn(),
        };

        const next = jest.fn();

        middleware(req, res, next);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalled();
        expect(next).not.toHaveBeenCalled();
    });
});

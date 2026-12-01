import request from "supertest";
import bcrypt from "bcrypt";

import app from "../src/app.js";
import { prisma } from "../src/config/index.js";
import { generateAccessToken } from "../src/utils/jwt.js";

let user;
let anotherUser;
let userToken;
let anotherUserToken;
let post;

beforeEach(async () => {
    await prisma.post.deleteMany();
    await prisma.user.deleteMany();
    await prisma.tag.deleteMany();

    const password = await bcrypt.hash("password123", 10);

    user = await prisma.user.create({
        data: {
            email: "owner@example.com",
            name: "Owner",
            password,
            role: "USER",
        },
    });

    anotherUser = await prisma.user.create({
        data: {
            email: "another@example.com",
            name: "Another User",
            password,
            role: "USER",
        },
    });

    userToken = generateAccessToken(user);
    anotherUserToken = generateAccessToken(anotherUser);

    post = await prisma.post.create({
        data: {
            title: "Test Post",
            content: "Test Content",
            authorId: user.id,
        },
    });
});

afterAll(async () => {
    await prisma.$disconnect();
});

describe("Posts RBAC", () => {
    test("DELETE /api/posts/:id - owner can delete own post", async () => {
        const response = await request(app)
            .delete(`/api/posts/${post.id}`)
            .set("Authorization", `Bearer ${userToken}`);

        expect(response.status).toBe(204);

        const deletedPost = await prisma.post.findUnique({
            where: { id: post.id },
        });

        expect(deletedPost).toBeNull();
    });

    test("DELETE /api/posts/:id - another user receives 403", async () => {
        const response = await request(app)
            .delete(`/api/posts/${post.id}`)
            .set("Authorization", `Bearer ${anotherUserToken}`);

        expect(response.status).toBe(403);

        const existingPost = await prisma.post.findUnique({
            where: { id: post.id },
        });

        expect(existingPost).not.toBeNull();
    });

    test("PATCH /api/posts/:id - owner can update own post", async () => {
        const response = await request(app)
            .patch(`/api/posts/${post.id}`)
            .set("Authorization", `Bearer ${userToken}`)
            .send({
                title: "Updated Post",
            });

        expect(response.status).toBe(200);
        expect(response.body.title).toBe("Updated Post");
    });

    test("GET /api/posts - authenticated user can view posts", async () => {
        const response = await request(app)
            .get("/api/posts")
            .set("Authorization", `Bearer ${userToken}`);

        expect(response.status).toBe(200);
        expect(response.body.data).toHaveLength(1);
    });
});

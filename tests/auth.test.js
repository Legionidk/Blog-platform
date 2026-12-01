import request from "supertest";
import bcrypt from "bcrypt";

import app from "../src/app.js";
import { prisma } from "../src/config/index.js";

beforeEach(async () => {
    await prisma.post.deleteMany();
    await prisma.user.deleteMany();
    await prisma.tag.deleteMany();
});

afterAll(async () => {
    await prisma.$disconnect();
});

describe("Authentication", () => {
    const userData = {
        email: "test@example.com",
        name: "Test User",
        password: "password123",
    };

    test("POST /auth/register - successful registration", async () => {
        const response = await request(app)
            .post("/auth/register")
            .send(userData);

        expect(response.status).toBe(201);
        expect(response.body.user.email).toBe(userData.email);
        expect(response.body.user.role).toBe("USER");
        expect(response.body.user.password).toBeUndefined();

        const user = await prisma.user.findUnique({
            where: { email: userData.email },
        });

        expect(user).not.toBeNull();
        expect(user.password).not.toBe(userData.password);

        expect(await bcrypt.compare(userData.password, user.password)).toBe(
            true,
        );
    });

    test("POST /auth/register - duplicate email", async () => {
        await request(app).post("/auth/register").send(userData);

        const response = await request(app)
            .post("/auth/register")
            .send(userData);

        expect(response.status).toBe(409);
        expect(response.body.error).toBe("Resource already exists");
    });

    test("POST /auth/login - successful login", async () => {
        await request(app).post("/auth/register").send(userData);

        const response = await request(app).post("/auth/login").send({
            email: userData.email,
            password: userData.password,
        });

        expect(response.status).toBe(200);
        expect(response.body.accessToken).toBeDefined();
        expect(response.body.user.email).toBe(userData.email);

        expect(response.headers["set-cookie"]).toBeDefined();

        expect(response.headers["set-cookie"][0]).toContain("HttpOnly");
    });

    test("POST /auth/login - incorrect password", async () => {
        await request(app).post("/auth/register").send(userData);

        const response = await request(app).post("/auth/login").send({
            email: userData.email,
            password: "wrongpassword",
        });

        expect(response.status).toBe(401);
        expect(response.body.error).toBe("Invalid email or password");
    });

    test("GET /auth/me - authenticated user", async () => {
        await request(app).post("/auth/register").send(userData);

        const login = await request(app).post("/auth/login").send({
            email: userData.email,
            password: userData.password,
        });

        const response = await request(app)
            .get("/auth/me")
            .set("Authorization", `Bearer ${login.body.accessToken}`);

        expect(response.status).toBe(200);
        expect(response.body.user.email).toBe(userData.email);
    });

    test("GET /auth/me - without token", async () => {
        const response = await request(app).get("/auth/me");

        expect(response.status).toBe(401);
    });

    test("POST /auth/refresh - refresh access token", async () => {
        await request(app).post("/auth/register").send(userData);

        const agent = request.agent(app);

        const login = await agent.post("/auth/login").send({
            email: userData.email,
            password: userData.password,
        });

        const response = await agent.post("/auth/refresh");

        expect(login.status).toBe(200);
        expect(response.status).toBe(200);
        expect(response.body.accessToken).toBeDefined();
    });

    test("POST /auth/logout - clear refresh cookie", async () => {
        const response = await request(app).post("/auth/logout");

        expect(response.status).toBe(200);
        expect(response.body.message).toBe("Logout successful");

        expect(response.headers["set-cookie"][0]).toContain("refreshToken=");
    });
});

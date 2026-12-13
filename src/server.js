import "dotenv/config";

import { createServer } from "node:http";

import app from "./app.js";
import { prisma } from "./config/index.js";
import { initializeSocket } from "./sockets/index.js";

const PORT = process.env.PORT || 3000;

const server = createServer(app);

const io = initializeSocket(server);

server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log("Socket.io is ready");
});

async function shutdown() {
    console.log("Shutting down server...");

    io.close(async () => {
        await prisma.$disconnect();
        process.exit(0);
    });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

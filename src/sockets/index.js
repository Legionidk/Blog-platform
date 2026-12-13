import { Server } from "socket.io";
import { verifyAccessToken } from "../utils/jwt.js";
import { prisma } from "../config/index.js";

const onlineUsers = new Map();

function getOnlineUsers() {
    return Array.from(onlineUsers.values()).map((entry) => ({
        id: entry.user.id,
        name: entry.user.name,
        email: entry.user.email,
    }));
}

function isValidRoomId(roomId) {
    return (
        typeof roomId === "string" && roomId.length > 0 && roomId.length <= 100
    );
}

export function initializeSocket(server) {
    const io = new Server(server, {
        cors: {
            origin: process.env.CLIENT_URL || "http://localhost:3000",
            credentials: true,
        },
    });

    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth?.token;

            if (!token) {
                return next(new Error("Authentication required"));
            }

            const payload = verifyAccessToken(token);

            const user = await prisma.user.findUnique({
                where: {
                    id: Number(payload.sub),
                },
                select: {
                    id: true,
                    name: true,
                    email: true,
                    role: true,
                },
            });

            if (!user) {
                return next(new Error("User no longer exists"));
            }

            socket.data.user = user;

            next();
        } catch {
            next(new Error("Invalid or expired access token"));
        }
    });

    io.on("connection", (socket) => {
        const user = socket.data.user;
        const userId = user.id;

        console.log(`User connected: ${user.name} (${userId})`);

        socket.join(`user:${userId}`);

        const isFirstConnection = !onlineUsers.has(userId);

        if (isFirstConnection) {
            onlineUsers.set(userId, {
                user,
                sockets: new Set(),
            });
        }

        onlineUsers.get(userId).sockets.add(socket.id);

        socket.emit("users:online", getOnlineUsers());

        if (isFirstConnection) {
            socket.broadcast.emit("user:online", {
                id: user.id,
                name: user.name,
            });
        }

        socket.on("message:send", (data) => {
            const { to, content } = data || {};

            if (
                !Number.isInteger(Number(to)) ||
                Number(to) <= 0 ||
                typeof content !== "string" ||
                !content.trim() ||
                content.length > 5000
            ) {
                return socket.emit("socket:error", {
                    error: "Invalid message data",
                });
            }

            const message = {
                from: {
                    id: user.id,
                    name: user.name,
                },
                to: Number(to),
                content: content.trim(),
                createdAt: new Date().toISOString(),
            };

            io.to(`user:${Number(to)}`).emit("message:new", message);

            io.to(`user:${userId}`).emit("message:new", message);
        });

        socket.on("room:join", (data) => {
            const { roomId } = data || {};

            if (!isValidRoomId(roomId)) {
                return socket.emit("socket:error", {
                    error: "Invalid room ID",
                });
            }

            socket.join(`room:${roomId}`);

            socket.to(`room:${roomId}`).emit("room:message", {
                type: "user:joined",
                user: {
                    id: user.id,
                    name: user.name,
                },
                roomId,
            });
        });

        socket.on("room:leave", (data) => {
            const { roomId } = data || {};

            if (!isValidRoomId(roomId)) {
                return socket.emit("socket:error", {
                    error: "Invalid room ID",
                });
            }

            socket.to(`room:${roomId}`).emit("room:message", {
                type: "user:left",
                user: {
                    id: user.id,
                    name: user.name,
                },
                roomId,
            });

            socket.leave(`room:${roomId}`);
        });

        socket.on("room:message", (data) => {
            const { roomId, content } = data || {};

            if (
                !isValidRoomId(roomId) ||
                typeof content !== "string" ||
                !content.trim() ||
                content.length > 5000
            ) {
                return socket.emit("socket:error", {
                    error: "Invalid room message data",
                });
            }

            const room = `room:${roomId}`;

            if (!socket.rooms.has(room)) {
                return socket.emit("socket:error", {
                    error: "You must join the room first",
                });
            }

            const message = {
                type: "message",
                roomId,
                from: {
                    id: user.id,
                    name: user.name,
                },
                content: content.trim(),
                createdAt: new Date().toISOString(),
            };

            io.to(room).emit("room:message", message);
        });

        socket.on("disconnect", () => {
            const entry = onlineUsers.get(userId);

            if (!entry) {
                return;
            }

            entry.sockets.delete(socket.id);

            if (entry.sockets.size === 0) {
                onlineUsers.delete(userId);

                socket.broadcast.emit("user:offline", {
                    id: user.id,
                    name: user.name,
                });

                console.log(`User disconnected: ${user.name} (${userId})`);
            }
        });
    });

    return io;
}

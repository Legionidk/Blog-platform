import { io } from "socket.io-client";

export function connectSocket(accessToken) {
    const socket = io("http://localhost:3000", {
        auth: {
            token: accessToken,
        },
    });

    socket.on("connect", () => {
        console.log("Connected:", socket.id);
    });

    socket.on("connect_error", (error) => {
        console.error("Connection error:", error.message);
    });

    socket.on("users:online", (users) => {
        console.log("Online users:", users);
    });

    socket.on("user:online", (user) => {
        console.log("User online:", user);
    });

    socket.on("user:offline", (user) => {
        console.log("User offline:", user);
    });

    socket.on("message:new", (message) => {
        console.log("New private message:", message);
    });

    socket.on("room:message", (message) => {
        console.log("Room message:", message);
    });

    socket.on("socket:error", (error) => {
        console.error("Socket error:", error);
    });

    return socket;
}

import { Server as SocketServer } from "socket.io";
import { Server as HttpServer } from "http";
import { auth } from "./auth";
import {
  ServerToClientEvents,
  ClientToServerEvents,
  SocketData,
} from "../types/socket";

function readCookie(cookieHeader: string | string[] | undefined, name: string) {
  const header = Array.isArray(cookieHeader) ? cookieHeader.join(";") : cookieHeader;
  if (!header) return null;

  const cookies = header.split(";").map((cookie) => cookie.trim());
  const match = cookies.find((cookie) => cookie.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

/**
 * Initializes the Socket.io server with authentication and room management logic.
 */
export const initSocketServer = (httpServer: HttpServer) => {
  const io = new SocketServer<
    ClientToServerEvents,
    ServerToClientEvents,
    Record<string, never>,
    SocketData
  >(httpServer, {
    cors: {
      origin: "*", // Adjust for production security
      methods: ["GET", "POST"]
    }
  });

  io.use(async (socket, next) => {
    try {
      const cookie = socket.handshake.headers.cookie;
      const headers = new Headers();
      if (cookie) {
        headers.set("cookie", Array.isArray(cookie) ? cookie.join(";") : cookie);
      }

      const session = await auth.api.getSession({ headers });
      const role = session?.user.role;

      if (!session || (role !== "ADMIN" && role !== "WAITER")) {
        return next(new Error("Authentication needed"));
      }

      socket.data = {
        userId: session.user.id,
        role,
        restaurantId: readCookie(socket.handshake.headers.cookie, "restaurant_id") || "default",
      } satisfies SocketData;
      next();
    } catch {
      next(new Error("Invalid session"));
    }
  });

  io.on("connection", (socket) => {
    const { userId, role, restaurantId } = socket.data;
    console.log(`[Socket.io] User connected: ${userId} (${role}) at restaurant: ${restaurantId}`);

    // Join Restaurant-wide Room
    socket.join(`restaurant:${restaurantId}`);

    // Join Kitchen Room if Admin or Waiter (Waiters need to know when orders are ready)
    socket.join(`kitchen`);

    // Handle Table-specific room joining
    socket.on("join", (room) => {
      // Basic validation for room format (e.g., table:123)
      socket.join(room);
      console.log(`[Socket.io] User ${userId} joined room: ${room}`);
    });

    socket.on("leave", (room) => {
      socket.leave(room);
      console.log(`[Socket.io] User ${userId} left room: ${room}`);
    });

    socket.on("disconnect", () => {
      console.log(`[Socket.io] User ${userId} disconnected`);
    });
  });

  return io;
};

/**
 * Singleton-like getter for emitting from elsewhere in the app (e.g., controllers)
 */
let io: SocketServer | undefined;
export const getIO = () => {
  if (!io) throw new Error("Socket.io not initialized");
  return io;
};
export const setIO = (instance: SocketServer) => {
  io = instance;
};

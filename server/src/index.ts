// This is the entry point of our backend. It creates the Express
// web server, configures it, and starts listening for requests.

import express from "express";
import cors from "cors";
import path from "path";
import dotenv from "dotenv";
import { pool } from "./db/pool.js";
import authRoutes from "./routes/auth.js";
import postRoutes from "./routes/posts.js";
import userRoutes from "./routes/users.js";

// Load environment variables from .env before anything else.
dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 4000;

// --- Middleware (runs on every request) ---

// Allow the React frontend (running on a different port) to call this API.
app.use(cors());

// Automatically parse JSON request bodies into req.body.
app.use(express.json());

// Serve uploaded images as static files.
// A file saved at uploads/photo.jpg becomes available at /uploads/photo.jpg
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

// --- Routes ---

// A simple health check so we can confirm the server is alive
// and that it can talk to the database.
app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  } catch (error) {
    console.error("Health check failed:", error);
    res.status(500).json({ status: "error", database: "not connected" });
  }
});

// Authentication routes: /api/auth/register and /api/auth/login
app.use("/api/auth", authRoutes);

// Post routes: create a post and read the feed
app.use("/api/posts", postRoutes);

// User routes: view a profile and that user's posts
app.use("/api/users", userRoutes);

// --- Error handler ---
// If any route or middleware (like the file upload) throws an error,
// Express sends it here. We return a clean JSON message instead of a
// default HTML error page. This must have four arguments to be
// recognized by Express as an error handler.
app.use(
  (err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error("Unhandled error:", err.message);
    res.status(400).json({ error: err.message });
  }
);

// --- Start the server ---
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

// Routes for creating an account (register) and logging in (login).
// Both return a JWT token the frontend stores and sends on future requests.

import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { query } from "../db/pool.js";

const router = Router();

// Helper: create a signed login token for a given user id.
function createToken(userId: number): string {
  return jwt.sign({ userId }, process.env.JWT_SECRET as string, {
    expiresIn: process.env.JWT_EXPIRES_IN,
  } as jwt.SignOptions);
}

// POST /api/auth/register
// Creates a new user account.
router.post("/register", async (req: Request, res: Response) => {
  const { username, email, password } = req.body;

  // --- Basic validation: make sure the input is usable ---
  if (!username || !email || !password) {
    return res
      .status(400)
      .json({ error: "Username, email, and password are all required." });
  }
  if (password.length < 6) {
    return res
      .status(400)
      .json({ error: "Password must be at least 6 characters long." });
  }

  try {
    // Stop early if the username or email is already taken.
    const existing = await query(
      "SELECT id FROM users WHERE username = $1 OR email = $2",
      [username, email]
    );
    if (existing.rows.length > 0) {
      return res
        .status(409)
        .json({ error: "That username or email is already in use." });
    }

    // Scramble the password before saving. The "10" is the cost factor:
    // higher is more secure but slower. 10 is a common, sensible default.
    const passwordHash = await bcrypt.hash(password, 10);

    // Insert the new user and get back the columns we want to return.
    // We never return password_hash to the client.
    const result = await query(
      `INSERT INTO users (username, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, username, email, bio, avatar_url, created_at`,
      [username, email, passwordHash]
    );

    const user = result.rows[0];
    const token = createToken(user.id);

    // 201 means "created".
    res.status(201).json({ user, token });
  } catch (error) {
    console.error("Register error:", error);
    res.status(500).json({ error: "Something went wrong creating your account." });
  }
});

// POST /api/auth/login
// Checks credentials and returns a token if they are correct.
router.post("/login", async (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required." });
  }

  try {
    // Look up the user by email.
    const result = await query("SELECT * FROM users WHERE email = $1", [email]);
    const user = result.rows[0];

    // For security, give the same vague message whether the email was
    // not found or the password was wrong. This avoids telling attackers
    // which emails exist in our system.
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    // Compare the typed password against the stored hash.
    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const token = createToken(user.id);

    // Send back the user without the password hash.
    res.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        bio: user.bio,
        avatar_url: user.avatar_url,
        created_at: user.created_at,
      },
      token,
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ error: "Something went wrong logging in." });
  }
});

export default router;

// This middleware protects routes that require a logged-in user.
// It checks the request for a valid JWT token. If the token is good,
// it attaches the user's id to the request and lets it continue.
// If not, it stops the request with a 401 (Unauthorized) error.

import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

// We add a "userId" field to Express's Request type so that, after this
// middleware runs, the rest of our code can read req.userId safely.
export interface AuthRequest extends Request {
  userId?: number;
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  // Tokens arrive in a header that looks like: "Authorization: Bearer <token>"
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "You must be logged in." });
  }

  // Remove the word "Bearer " to get just the token itself.
  const token = authHeader.split(" ")[1];

  try {
    // verify() checks the token's signature and that it has not expired.
    // If anything is wrong it throws an error, caught below.
    const payload = jwt.verify(token, process.env.JWT_SECRET as string) as {
      userId: number;
    };

    // Remember who the user is for the next handler in the chain.
    req.userId = payload.userId;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token." });
  }
}

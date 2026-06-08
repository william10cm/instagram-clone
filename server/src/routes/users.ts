// Routes for viewing user profiles.

import { Router, Response } from "express";
import { query } from "../db/pool.js";
import { requireAuth, AuthRequest } from "../middleware/auth.js";

const router = Router();

// GET /api/users/:username
// Return a user's public profile plus all of their posts (newest first).
// Protected so we can mark whether the current viewer liked each post.
router.get("/:username", requireAuth, async (req: AuthRequest, res: Response) => {
  const { username } = req.params;

  try {
    // 1) Find the user. We never include the password hash.
    const userResult = await query(
      `SELECT id, username, bio, avatar_url, created_at
       FROM users
       WHERE username = $1`,
      [username]
    );

    const user = userResult.rows[0];
    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }

    // 2) Find that user's posts, with like and comment counts. This is the
    //    same idea as the feed query, but filtered to one author.
    const postsResult = await query(
      `SELECT
         p.id,
         p.image_url,
         p.caption,
         p.created_at,
         COUNT(DISTINCT l.id) AS like_count,
         COUNT(DISTINCT c.id) AS comment_count,
         COALESCE(BOOL_OR(l.user_id = $1), false) AS liked_by_me
       FROM posts p
       LEFT JOIN likes l ON l.post_id = p.id
       LEFT JOIN comments c ON c.post_id = p.id
       WHERE p.user_id = $2
       GROUP BY p.id
       ORDER BY p.created_at DESC`,
      [req.userId, user.id]
    );

    const posts = postsResult.rows.map((row) => ({
      ...row,
      like_count: Number(row.like_count),
      comment_count: Number(row.comment_count),
    }));

    res.json({
      user: { ...user, post_count: posts.length },
      posts,
    });
  } catch (error) {
    console.error("Profile error:", error);
    res.status(500).json({ error: "Something went wrong loading the profile." });
  }
});

export default router;

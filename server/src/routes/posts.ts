// Routes for creating posts and reading the feed.

import { Router, Response } from "express";
import { query } from "../db/pool.js";
import { requireAuth, AuthRequest } from "../middleware/auth.js";
import { upload, saveImage, deleteImage } from "../storage.js";

const router = Router();

// POST /api/posts
// Create a new post. Protected: only logged-in users can post.
// upload.single("image") reads ONE uploaded file from the "image" form field
// and saves it to disk before our handler runs. The saved file info is on req.file.
router.post(
  "/",
  requireAuth,
  upload.single("image"),
  async (req: AuthRequest, res: Response) => {
    // The caption is optional; default to an empty string.
    const caption = (req.body.caption as string) || "";

    if (!req.file) {
      return res.status(400).json({ error: "A photo is required." });
    }

    try {
      // Upload the photo to S3 and get back the public URL to store.
      const imageUrl = await saveImage(req.file);

      const result = await query(
        `INSERT INTO posts (user_id, image_url, caption)
         VALUES ($1, $2, $3)
         RETURNING id, user_id, image_url, caption, created_at`,
        [req.userId, imageUrl, caption]
      );

      res.status(201).json(result.rows[0]);
    } catch (error) {
      console.error("Create post error:", error);
      res.status(500).json({ error: "Something went wrong creating your post." });
    }
  }
);

// GET /api/posts
// Return the feed: every post, newest first, with the author's info and
// counts of likes and comments. Protected so we can also tell the frontend
// whether the current user has already liked each post.
router.get("/", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const result = await query(
      `SELECT
         p.id,
         p.image_url,
         p.caption,
         p.created_at,
         u.id   AS author_id,
         u.username,
         u.avatar_url,
         COUNT(DISTINCT l.id) AS like_count,
         COUNT(DISTINCT c.id) AS comment_count,
         -- true if one of the likes on this post belongs to the current user
         COALESCE(BOOL_OR(l.user_id = $1), false) AS liked_by_me
       FROM posts p
       JOIN users u ON u.id = p.user_id
       LEFT JOIN likes l ON l.post_id = p.id
       LEFT JOIN comments c ON c.post_id = p.id
       GROUP BY p.id, u.id
       ORDER BY p.created_at DESC`,
      [req.userId]
    );

    // The COUNT() values come back as strings (Postgres bigint), so we
    // convert them to plain numbers for the frontend.
    const posts = result.rows.map((row) => ({
      ...row,
      like_count: Number(row.like_count),
      comment_count: Number(row.comment_count),
    }));

    res.json(posts);
  } catch (error) {
    console.error("Feed error:", error);
    res.status(500).json({ error: "Something went wrong loading the feed." });
  }
});

// DELETE /api/posts/:postId
// Delete a post. Protected, and only the post's own author may delete it.
// We remove the photo from S3 first, then the row from the database. The
// post's likes and comments are removed automatically by the ON DELETE
// CASCADE rules in the schema, so we don't touch those tables here.
router.delete("/:postId", requireAuth, async (req: AuthRequest, res: Response) => {
  const postId = Number(req.params.postId);

  try {
    // Look up who owns the post and where its photo lives.
    const found = await query(
      "SELECT user_id, image_url FROM posts WHERE id = $1",
      [postId]
    );

    const post = found.rows[0];
    if (!post) {
      return res.status(404).json({ error: "Post not found." });
    }

    // Only the author can delete their own post.
    if (post.user_id !== req.userId) {
      return res.status(403).json({ error: "You can only delete your own posts." });
    }

    // Remove the image from S3, then remove the database row.
    await deleteImage(post.image_url);
    await query("DELETE FROM posts WHERE id = $1", [postId]);

    res.json({ success: true });
  } catch (error) {
    console.error("Delete post error:", error);
    res.status(500).json({ error: "Something went wrong deleting your post." });
  }
});

// Helper: count how many likes a post currently has.
async function countLikes(postId: number): Promise<number> {
  const result = await query(
    "SELECT COUNT(*) AS count FROM likes WHERE post_id = $1",
    [postId]
  );
  return Number(result.rows[0].count);
}

// POST /api/posts/:postId/like
// Like a post. Protected. If the user already liked it, nothing changes
// (the UNIQUE rule plus "ON CONFLICT DO NOTHING" keeps it to one like).
router.post("/:postId/like", requireAuth, async (req: AuthRequest, res: Response) => {
  const postId = Number(req.params.postId);

  try {
    await query(
      `INSERT INTO likes (user_id, post_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, post_id) DO NOTHING`,
      [req.userId, postId]
    );

    const likeCount = await countLikes(postId);
    res.json({ liked: true, like_count: likeCount });
  } catch (error) {
    console.error("Like error:", error);
    res.status(500).json({ error: "Something went wrong liking the post." });
  }
});

// DELETE /api/posts/:postId/like
// Remove the current user's like from a post. Protected.
router.delete("/:postId/like", requireAuth, async (req: AuthRequest, res: Response) => {
  const postId = Number(req.params.postId);

  try {
    await query("DELETE FROM likes WHERE user_id = $1 AND post_id = $2", [
      req.userId,
      postId,
    ]);

    const likeCount = await countLikes(postId);
    res.json({ liked: false, like_count: likeCount });
  } catch (error) {
    console.error("Unlike error:", error);
    res.status(500).json({ error: "Something went wrong unliking the post." });
  }
});

// GET /api/posts/:postId/comments
// List all comments on a post, oldest first, with each author's username.
router.get("/:postId/comments", requireAuth, async (req: AuthRequest, res: Response) => {
  const postId = Number(req.params.postId);

  try {
    const result = await query(
      `SELECT
         c.id,
         c.body,
         c.created_at,
         u.id AS author_id,
         u.username
       FROM comments c
       JOIN users u ON u.id = c.user_id
       WHERE c.post_id = $1
       ORDER BY c.created_at ASC`,
      [postId]
    );
    res.json(result.rows);
  } catch (error) {
    console.error("List comments error:", error);
    res.status(500).json({ error: "Something went wrong loading comments." });
  }
});

// POST /api/posts/:postId/comments
// Add a comment to a post. Protected.
router.post("/:postId/comments", requireAuth, async (req: AuthRequest, res: Response) => {
  const postId = Number(req.params.postId);
  const body = (req.body.body as string)?.trim();

  if (!body) {
    return res.status(400).json({ error: "Comment text is required." });
  }

  try {
    // Insert the comment, then read it back joined with the author's
    // username so the frontend can show it immediately.
    const inserted = await query(
      `INSERT INTO comments (user_id, post_id, body)
       VALUES ($1, $2, $3)
       RETURNING id`,
      [req.userId, postId, body]
    );

    const result = await query(
      `SELECT c.id, c.body, c.created_at, u.id AS author_id, u.username
       FROM comments c
       JOIN users u ON u.id = c.user_id
       WHERE c.id = $1`,
      [inserted.rows[0].id]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error("Add comment error:", error);
    res.status(500).json({ error: "Something went wrong adding your comment." });
  }
});

export default router;

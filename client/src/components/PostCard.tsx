// A single post in the feed: the photo, caption, like button, and comments.
// This component manages its own small piece of state (whether the current
// user has liked it, the like count, and the list of comments) so each card
// updates independently when you interact with it.

import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth/AuthContext';
import type { Post, Comment } from '../types';
import './PostCard.css';

// Turn an ISO date string into something friendly like "Jun 8, 2026".
function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

// onDeleted lets the parent list remove this post from the screen once the
// server confirms it's gone. It's optional so PostCard still works anywhere
// deletion isn't wired up.
export default function PostCard({
  post,
  onDeleted,
}: {
  post: Post;
  onDeleted?: (postId: number) => void;
}) {
  // The logged-in user, so we can show the Delete button only on their posts.
  const { user } = useAuth();
  const isOwner = user?.id === post.author_id;

  // Like state starts from what the server told us in the feed.
  const [liked, setLiked] = useState(post.liked_by_me);
  const [likeCount, setLikeCount] = useState(post.like_count);

  // Comment state. We only load comments when the user opens them.
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentCount, setCommentCount] = useState(post.comment_count);
  const [newComment, setNewComment] = useState('');

  // Like or unlike, depending on the current state. We update the screen
  // from the count the server returns, so it always stays accurate.
  async function toggleLike() {
    try {
      const result = await api<{ liked: boolean; like_count: number }>(
        `/posts/${post.id}/like`,
        { method: liked ? 'DELETE' : 'POST' }
      );
      setLiked(result.liked);
      setLikeCount(result.like_count);
    } catch (err) {
      console.error('Failed to update like:', err);
    }
  }

  // Open the comments section, loading the comments the first time.
  async function toggleComments() {
    const opening = !commentsOpen;
    setCommentsOpen(opening);

    if (opening) {
      try {
        const list = await api<Comment[]>(`/posts/${post.id}/comments`);
        setComments(list);
      } catch (err) {
        console.error('Failed to load comments:', err);
      }
    }
  }

  // Submit a new comment, then add it to the list we already have.
  async function handleAddComment(event: FormEvent) {
    event.preventDefault();
    const text = newComment.trim();
    if (!text) return;

    try {
      const created = await api<Comment>(`/posts/${post.id}/comments`, {
        method: 'POST',
        body: { body: text },
      });
      setComments((prev) => [...prev, created]);
      setCommentCount((count) => count + 1);
      setNewComment('');
    } catch (err) {
      console.error('Failed to add comment:', err);
    }
  }

  // Delete this post (photo + record) after a confirmation. On success we
  // tell the parent so it can remove this card from the list.
  async function handleDelete() {
    if (!window.confirm('Delete this post? This cannot be undone.')) return;

    try {
      await api(`/posts/${post.id}`, { method: 'DELETE' });
      onDeleted?.(post.id);
    } catch (err) {
      console.error('Failed to delete post:', err);
    }
  }

  return (
    <article className="post-card">
      {/* Header: who posted it */}
      <header className="post-header">
        <Link to={`/profile/${post.username}`} className="post-author">
          {post.username}
        </Link>
        <div className="post-header-right">
          <span className="post-date">{formatDate(post.created_at)}</span>
          {/* Only the author sees the Delete button on their own posts. */}
          {isOwner && (
            <button className="post-delete" onClick={handleDelete}>
              Delete
            </button>
          )}
        </div>
      </header>

      {/* The photo itself */}
      <img className="post-image" src={post.image_url} alt={post.caption} />

      {/* Like button and count */}
      <div className="post-actions">
        <button
          className={liked ? 'like-button liked' : 'like-button'}
          onClick={toggleLike}
        >
          {liked ? '♥' : '♡'}
        </button>
        <span className="post-likes">
          {likeCount} {likeCount === 1 ? 'like' : 'likes'}
        </span>
      </div>

      {/* Caption */}
      {post.caption && (
        <p className="post-caption">
          <span className="post-author">{post.username}</span> {post.caption}
        </p>
      )}

      {/* Toggle to show/hide comments */}
      <button className="post-comments-toggle" onClick={toggleComments}>
        {commentsOpen ? 'Hide comments' : `View comments (${commentCount})`}
      </button>

      {commentsOpen && (
        <div className="post-comments">
          {comments.length === 0 ? (
            <p className="post-no-comments">No comments yet.</p>
          ) : (
            comments.map((comment) => (
              <p key={comment.id} className="comment">
                <Link to={`/profile/${comment.username}`} className="post-author">
                  {comment.username}
                </Link>{' '}
                {comment.body}
              </p>
            ))
          )}

          {/* Add a new comment */}
          <form className="comment-form" onSubmit={handleAddComment}>
            <input
              type="text"
              placeholder="Add a comment..."
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
            />
            <button type="submit">Post</button>
          </form>
        </div>
      )}
    </article>
  );
}

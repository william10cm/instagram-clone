import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth/AuthContext';
import type { Post, Comment } from '../types';
import './PostCard.css';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function PostCard({
  post,
  onDeleted,
}: {
  post: Post;
  onDeleted?: (postId: number) => void;
}) {
  const { user } = useAuth();
  const isOwner = user?.id === post.author_id;

  const [liked, setLiked] = useState(post.liked_by_me);
  const [likeCount, setLikeCount] = useState(post.like_count);

  const [comments, setComments] = useState<Comment[]>([]);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentCount, setCommentCount] = useState(post.comment_count);
  const [newComment, setNewComment] = useState('');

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
      <header className="post-header">
        <Link to={`/profile/${post.username}`} className="post-author">
          {post.username}
        </Link>
        <div className="post-header-right">
          <span className="post-date">{formatDate(post.created_at)}</span>
          {isOwner && (
            <button className="post-delete" onClick={handleDelete}>
              Delete
            </button>
          )}
        </div>
      </header>

      <img className="post-image" src={post.image_url} alt={post.caption} />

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

      {post.caption && (
        <p className="post-caption">
          <span className="post-author">{post.username}</span> {post.caption}
        </p>
      )}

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

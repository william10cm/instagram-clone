// The feed: a list of every post, newest first. We load the posts once
// when the page first appears.

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import type { Post } from '../types';
import PostCard from '../components/PostCard';
import './FeedPage.css';

export default function FeedPage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // useEffect with an empty [] dependency list runs once, after the first
  // render. This is where we fetch the feed.
  useEffect(() => {
    api<Post[]>('/posts')
      .then((data) => setPosts(data))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load feed.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <p className="feed-message">Loading feed...</p>;
  }

  if (error) {
    return <p className="feed-message">{error}</p>;
  }

  if (posts.length === 0) {
    return (
      <div className="feed-empty">
        <p>No posts yet.</p>
        <Link to="/upload">Share the first photo!</Link>
      </div>
    );
  }

  // Drop a post from the feed once it's been deleted on the server.
  function handleDeleted(postId: number) {
    setPosts((prev) => prev.filter((post) => post.id !== postId));
  }

  return (
    <div className="feed">
      {posts.map((post) => (
        <PostCard key={post.id} post={post} onDeleted={handleDeleted} />
      ))}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api';
import type { User, Post } from '../types';
import PostCard from '../components/PostCard';
import './ProfilePage.css';

interface ProfileResponse {
  user: User & { post_count: number };
  posts: Post[];
}

export default function ProfilePage() {
  const { username } = useParams<{ username: string }>();

  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');

    api<ProfileResponse>(`/users/${username}`)
      .then((data) => setProfile(data))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load profile.'))
      .finally(() => setLoading(false));
  }, [username]);

  if (loading) {
    return <p className="profile-message">Loading profile...</p>;
  }

  if (error || !profile) {
    return <p className="profile-message">{error || 'Profile not found.'}</p>;
  }

  function handleDeleted(postId: number) {
    setProfile((prev) =>
      prev
        ? {
            user: { ...prev.user, post_count: prev.user.post_count - 1 },
            posts: prev.posts.filter((post) => post.id !== postId),
          }
        : prev
    );
  }

  const { user, posts } = profile;

  const postsWithAuthor: Post[] = posts.map((post) => ({
    ...post,
    username: user.username,
    author_id: user.id,
    avatar_url: user.avatar_url,
  }));

  return (
    <div className="profile">
      <header className="profile-header">
        <h1 className="profile-username">{user.username}</h1>
        <p className="profile-count">
          {user.post_count} {user.post_count === 1 ? 'post' : 'posts'}
        </p>
        {user.bio && <p className="profile-bio">{user.bio}</p>}
      </header>

      {posts.length === 0 ? (
        <p className="profile-message">No posts yet.</p>
      ) : (
        <div className="profile-posts">
          {postsWithAuthor.map((post) => (
            <PostCard key={post.id} post={post} onDeleted={handleDeleted} />
          ))}
        </div>
      )}
    </div>
  );
}

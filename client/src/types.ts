// Shared TypeScript types describing the data our API returns.
// Keeping them in one place means every component agrees on the shapes.

export interface User {
  id: number;
  username: string;
  email?: string;
  bio: string;
  avatar_url: string | null;
  created_at: string;
}

export interface Post {
  id: number;
  image_url: string;
  caption: string;
  created_at: string;
  author_id: number;
  username: string;
  avatar_url: string | null;
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
}

export interface Comment {
  id: number;
  body: string;
  created_at: string;
  author_id: number;
  username: string;
}

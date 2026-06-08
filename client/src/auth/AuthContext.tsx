// This file manages WHO is logged in, for the whole app.
//
// React "Context" lets us share the current user with every component
// without passing props down manually through each level. Any component
// can call useAuth() to read the user or to log in / out.

import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from '../api';
import type { User } from '../types';

// The shape of everything our auth context provides.
interface AuthContextValue {
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// The API returns this shape from /auth/login and /auth/register.
interface AuthResponse {
  user: User;
  token: string;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  // Start by reading any saved user from localStorage so a page refresh
  // keeps the user logged in.
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('user');
    return saved ? (JSON.parse(saved) as User) : null;
  });

  // Save the token and user after a successful login or registration.
  function saveSession(data: AuthResponse) {
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    setUser(data.user);
  }

  async function login(email: string, password: string) {
    const data = await api<AuthResponse>('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    saveSession(data);
  }

  async function register(username: string, email: string, password: string) {
    const data = await api<AuthResponse>('/auth/register', {
      method: 'POST',
      body: { username, email, password },
    });
    saveSession(data);
  }

  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// A convenience hook so components can write: const { user } = useAuth();
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return context;
}

// A wrapper for pages that require login. If there is no logged-in user,
// it redirects to the login page instead of showing the page.

import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';

export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  // "replace" swaps the history entry so the back button doesn't return
  // the user to a protected page they can't see.
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

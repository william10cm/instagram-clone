// The login page: email + password form. On success it sends the user
// to the feed. On failure it shows the error message from the server.

import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import './LoginPage.css';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  // Local state for the two inputs and any error to display.
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent) {
    event.preventDefault(); // stop the browser from reloading the page
    setError('');

    try {
      await login(email, password);
      navigate('/'); // go to the feed
    } catch (err) {
      // The api helper throws an Error with the server's message.
      setError(err instanceof Error ? err.message : 'Login failed.');
    }
  }

  return (
    <div className="auth">
      <h1 className="auth-title">Photogram</h1>
      <p className="auth-subtitle">Log in to see photos from everyone.</p>

      <form className="auth-form" onSubmit={handleSubmit}>
        {/* Show the error only if there is one. */}
        {error && <p className="auth-error">{error}</p>}

        <label className="auth-label">
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>

        <label className="auth-label">
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>

        <button type="submit" className="auth-button">
          Log in
        </button>
      </form>

      <p className="auth-switch">
        Don&apos;t have an account? <Link to="/register">Sign up</Link>
      </p>
    </div>
  );
}

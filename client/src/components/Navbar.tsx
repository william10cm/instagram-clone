// The top navigation bar, shown on every page when logged in.
// It links to the feed, the upload page, the user's own profile,
// and provides a logout button.

import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import './Navbar.css';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // If nobody is logged in, don't show the navbar at all.
  if (!user) {
    return null;
  }

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="navbar-logo">
          Photogram
        </Link>

        <div className="navbar-links">
          <Link to="/">Feed</Link>
          <Link to="/upload">Upload</Link>
          <Link to={`/profile/${user.username}`}>Profile</Link>
          <button className="navbar-logout" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </div>
    </nav>
  );
}

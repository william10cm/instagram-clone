import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import App from './App';

// Load our global styles. Order matters: variables first (so the values
// exist), then the global base styles that use them.
import './styles/variables.css';
import './styles/global.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* BrowserRouter enables page navigation without full reloads. */}
    <BrowserRouter>
      {/* AuthProvider makes the logged-in user available everywhere. */}
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);

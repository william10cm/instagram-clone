// A small wrapper around the browser's fetch() so the rest of the app
// can call our API without repeating the same boilerplate everywhere.
//
// It does three jobs:
//   1. Adds the "/api" prefix to every path.
//   2. Attaches the logged-in user's token (if we have one).
//   3. Throws a helpful Error when the server responds with a failure,
//      so components can show the message in a catch block.

// Read the saved login token from the browser's localStorage.
function getToken(): string | null {
  return localStorage.getItem('token');
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE';
  // A plain object is sent as JSON. FormData (for file uploads) is sent as-is.
  body?: object | FormData;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body } = options;

  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Build the request. FormData sets its own Content-Type (with the file
  // boundary), so we only set JSON headers for plain objects.
  let requestBody: BodyInit | undefined;
  if (body instanceof FormData) {
    requestBody = body;
  } else if (body) {
    headers['Content-Type'] = 'application/json';
    requestBody = JSON.stringify(body);
  }

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: requestBody,
  });

  // Try to read the JSON response. Some responses (rare) may be empty.
  const data = await response.json().catch(() => ({}));

  // If a request that DID include a token comes back as 401 Unauthorized,
  // the saved token is missing, expired, or invalid. Clear the stale
  // session and send the user back to the login page so they aren't stuck
  // in a broken "logged in" state. (Login/register calls send no token, so
  // their 401 "wrong password" errors fall through to the throw below.)
  if (response.status === 401 && token) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    if (window.location.pathname !== '/login') {
      window.location.href = '/login';
    }
  }

  if (!response.ok) {
    // The backend always sends { error: "..." } on failure.
    throw new Error(data.error || 'Something went wrong.');
  }

  return data as T;
}

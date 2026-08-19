// Client-side auth helpers (Plain Clerk, Core 3).
// - Framework-agnostic module: no React imports, no hook usage.
// - Depends only on browser globals; never imported by src/lib (cycle rule).
// - Token is supplied from the React tree (AuthBridge inside <ClerkProvider>)
//   and read by src/api/client/httpClient.js to attach `Authorization: Bearer`.

const TOKEN_KEY = 'quiz_auth_token_v1';

const isBrowser = () => typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';

export function getAuthToken() {
  if (!isBrowser()) return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token) {
  if (!isBrowser()) return;
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore storage failures
  }
}

export function clearAuthToken() {
  setAuthToken(null);
}

export function isSignedIn() {
  return Boolean(getAuthToken());
}

// True when Clerk is configured at runtime (Vite exposes only VITE_* vars).
// Components use this to avoid rendering Clerk-only components when the app
// runs in anonymous/local-first mode (no publishable key configured).
export function isAuthEnabled() {
  try {
    return Boolean(import.meta.env?.VITE_CLERK_PUBLISHABLE_KEY);
  } catch {
    return false;
  }
}

export function signOut() {
  // Thin seam. The actual Clerk session teardown is handled by the React
  // layer (e.g. `<SignOutButton/>` from @clerk/react); here we only drop the
  // cached token so subsequent API calls stop sending Authorization headers.
  clearAuthToken();
}
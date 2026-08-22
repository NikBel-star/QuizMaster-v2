// Client-side subscription API (Phase 4C).
// Framework-agnostic: no React imports, no hook usage.
// Depends only on browser globals + httpClient.

import { request } from './client/httpClient.js';
import { isAuthEnabled, isSignedIn } from './auth.js';

const isBrowser = () => typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';

// Cached subscription status (in-memory, per-session).  Cleared on page reload
// so we always re-fetch on mount.  Not persisted to localStorage — the server
// is the source of truth for subscriptions.
let cachedSub = null;

// Fetch current subscription status from the server.  Returns null when
// billing is not configured or the user is not signed in.
export async function getSubscription() {
  if (!isAuthEnabled() || !isSignedIn()) return null;
  try {
    const sub = await request('/api/subscriptions');
    cachedSub = sub;
    return sub;
  } catch {
    return cachedSub; // stale cache on network failure
  }
}

// Initiate Stripe Checkout — redirects the browser to the Stripe-hosted
// checkout page.  Returns false when billing is not configured.
export async function startCheckout() {
  if (!isAuthEnabled() || !isSignedIn()) return false;
  try {
    const { url } = await request('/api/subscriptions/checkout', { method: 'POST' });
    if (url) {
      window.location.href = url;
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

// Convenience: check if the current user has an active Pro subscription.
// Used for paywall gating on custom content surfaces.
export function hasProSubscription(sub) {
  if (!sub) return false;
  return sub.plan === 'pro' && sub.status === 'active';
}

// Server-authoritative check: mirrors hasAccess() logic (pro, trial, dormant).
// The server computes this on GET /api/subscriptions — client just reads the flag.
export function hasCustomContentAccess(sub) {
  return Boolean(sub?.isCustomContentAllowed);
}

// Check if billing is available (Stripe configured + user signed in).
export function isBillingAvailable() {
  return isAuthEnabled() && isSignedIn();
}

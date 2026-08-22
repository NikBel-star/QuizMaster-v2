// Minimal paywall overlay for custom content surfaces (Phase 4C).
// Shows a lock icon + "Go Pro" CTA when the user lacks content access.
// Server-authoritative: isCustomContentAllowed from GET /api/subscriptions.
// This is NEVER a security mechanism — the server enforces access via
// requireAccessOr403().  The overlay is purely informational/UX.

import React from 'react';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { startCheckout, hasCustomContentAccess, isBillingAvailable } from '@/api/subscriptions';

export default function PaywallOverlay({ subscription, children }) {
  // Billing not configured or user not signed in — show content (no paywall).
  if (!isBillingAvailable()) return children;

  // Server-authoritative: trial/pro/dormant users can access custom content.
  if (hasCustomContentAccess(subscription)) return children;

  // Free/trial user — show paywall overlay.
  return (
    <div className="relative">
      <div className="opacity-40 pointer-events-none select-none">{children}</div>
      <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/80 backdrop-blur-sm rounded-2xl">
        <Lock className="w-10 h-10 text-muted-foreground mb-3" />
        <p className="text-sm font-medium text-muted-foreground mb-4">
          Pro subscription required
        </p>
        <Button onClick={() => startCheckout()} size="sm">
          Go Pro
        </Button>
      </div>
    </div>
  );
}

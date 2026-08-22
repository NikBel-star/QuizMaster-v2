import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { open } from 'sqlite';
import sqlite3 from 'sqlite3';
import path from 'path';
import { randomUUID } from 'crypto';
import { fileURLToPath } from 'url';
import { defaultQuestions, CATEGORIES, fillBlankQuestions } from './server/seed-data.js';
import {
  normalizeMcqToWire,
  normalizeFillBlankToWire,
  parseQuizFromWire,
  quizToDb,
  categoryToWire,
  categoryToDb,
  domainToWire,
  domainToDb,
  normalizeSlug,
  buildQuizBankDocument,
  historyToWire,
  historyToDb,
} from './src/lib/schema.js';
import compression from 'compression';
import { clerkMiddleware, requireAuth, getAuth } from '@clerk/express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Client origin for CORS and Stripe Checkout redirect URLs.
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || '*';

const app = express();
app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }));
app.use(compression());

// ── Stripe (Phase 4B) ────────────────────────────────────────────────
// Server-side only; the Stripe SDK never enters the Vite bundle.
// Billing is optional at runtime — without keys the app works exactly as before.
const STRIPE_ENABLED = Boolean(process.env.STRIPE_SECRET_KEY);
let stripe = null;
if (STRIPE_ENABLED) {
  const { default: Stripe } = await import('stripe');
  stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
}

const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || '';
const STRIPE_PRICE_ID_FALLBACK = process.env.STRIPE_PRICE_ID || '';

// ── Stripe webhook (raw-body capture BEFORE global express.json()) ───
// The Stripe-Signature header requires the exact request body bytes.
// This route is registered first with its own express.json() that captures
// req.rawBody for signature verification.  All other routes are parsed
// by the global express.json() registered below.
if (STRIPE_ENABLED) {
  app.post('/api/webhooks/stripe',
    express.json({
      verify: (req, _res, buf) => { req.rawBody = buf; },
    }),
    async (req, res) => {
      const sig = req.headers['stripe-signature'];
      if (!sig || !STRIPE_WEBHOOK_SECRET) {
        return res.status(400).json({ error: 'Missing Stripe signature or webhook secret' });
      }

      let event;
      try {
        event = stripe.webhooks.constructEvent(req.rawBody, sig, STRIPE_WEBHOOK_SECRET);
      } catch (err) {
        console.error('Webhook signature verification failed:', err.message);
        return res.status(400).json({ error: 'Invalid signature' });
      }

      try {
        switch (event.type) {
          case 'checkout.session.completed': {
            const session = event.data.object;
            const userId = session.client_reference_id || session.metadata?.userId;
            if (!userId) {
              console.error('checkout.session.completed: missing userId', session.id);
              break;
            }
            const customerId = session.customer;
            const subscriptionId = session.subscription;
            const now = new Date().toISOString();
            // Idempotent: keyed by user_id (subscriptions PK).
            // If row exists, update stripe fields; if not, insert new row.
            // paid_at is only set on first purchase (COALESCE preserves existing value).
            await db.run(
              `INSERT INTO subscriptions (user_id, stripe_customer_id, stripe_subscription_id, plan, status, paid_at, updated_at)
               VALUES (?, ?, ?, 'pro', 'active', ?, ?)
               ON CONFLICT(user_id) DO UPDATE SET
                 stripe_customer_id = COALESCE(excluded.stripe_customer_id, stripe_customer_id),
                 stripe_subscription_id = COALESCE(excluded.stripe_subscription_id, stripe_subscription_id),
                 plan = 'pro',
                 status = 'active',
                 paid_at = COALESCE(subscriptions.paid_at, excluded.paid_at),
                 updated_at = excluded.updated_at`,
              [userId, customerId, subscriptionId, now, now]
            );
            break;
          }
          case 'customer.subscription.updated': {
            const sub = event.data.object;
            const userId = sub.metadata?.userId;
            if (!userId) {
              console.error('customer.subscription.updated: missing userId', sub.id);
              break;
            }
            await db.run(
              `UPDATE subscriptions
               SET status = ?,
                   plan = CASE WHEN ? = 'active' THEN 'pro' ELSE plan END,
                   current_period_end = ?,
                   updated_at = ?
               WHERE user_id = ?`,
              [sub.status, sub.status, sub.current_period_end ? new Date(sub.current_period_end * 1000).toISOString() : null,
               new Date().toISOString(), userId]
            );
            break;
          }
          case 'customer.subscription.deleted': {
            const sub = event.data.object;
            const userId = sub.metadata?.userId;
            if (!userId) {
              console.error('customer.subscription.deleted: missing userId', sub.id);
              break;
            }
            await db.run(
              `UPDATE subscriptions SET status = 'canceled', updated_at = ? WHERE user_id = ?`,
              [new Date().toISOString(), userId]
            );
            break;
          }
          case 'invoice.payment_succeeded': {
            const invoice = event.data.object;
            const subscriptionId = invoice.subscription;
            if (!subscriptionId) {
              console.error('invoice.payment_succeeded: missing subscription id', invoice.id);
              break;
            }
            // Resolve userId via stripe_subscription_id lookup.
            const subRow = await db.get(
              'SELECT user_id FROM subscriptions WHERE stripe_subscription_id = ?',
              [subscriptionId]
            );
            if (!subRow) {
              console.error('invoice.payment_succeeded: no subscription row for', subscriptionId);
              break;
            }
            // Extend expires_at from the new period end.
            const periodEnd = invoice.lines?.data?.[0]?.period?.end;
            const expiresAt = periodEnd
              ? new Date(periodEnd * 1000).toISOString()
              : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
            await db.run(
              `UPDATE subscriptions
               SET expires_at = ?,
                   current_period_end = ?,
                   updated_at = ?
               WHERE user_id = ?`,
              [expiresAt, expiresAt, new Date().toISOString(), subRow.user_id]
            );
            break;
          }
          default:
            // Unhandled event type — return 200 to acknowledge receipt (Refinement 4).
            break;
        }
      } catch (err) {
        console.error('Webhook handler error:', event.type, err.message);
      }

      // Always return 200 for successfully-processed events (Stripe retries on non-2xx).
      res.json({ received: true });
    }
  );
}

// Global JSON parser — all routes below (except the webhook above) use this.
app.use(express.json());

// Clerk is optional at runtime. With CLERK_SECRET_KEY configured the session
// middleware is mounted (auth-optional; requireAuthOrReject is applied per-route on
// AUTH endpoints below). Without keys the app runs in anonymous/local-first
// mode: protected routes stay guarded (401) so the client falls back to its
// localStorage state — matching the Phase 2 fail-safe design.
const CLERK_ENABLED = Boolean(process.env.CLERK_SECRET_KEY);
if (CLERK_ENABLED) {
  app.use(clerkMiddleware());
}

// Per-route guard for AUTH endpoints. With Clerk mounted it delegates to
// requireAuthOrReject; without keys it rejects with 401 (anonymous fallback).
const requireAuthOrReject = CLERK_ENABLED
  ? requireAuth()
  : (req, res) => res.status(401).json({ error: 'Authentication required' });

// ── App Settings Cache (Phase E4.5) ─────────────────────────────
let settingsCache = {};
let settingsLoaded = false;

async function loadSettingsCache() {
  const rows = await db.all('SELECT key, value FROM app_settings');
  settingsCache = {};
  for (const r of rows) settingsCache[r.key] = r.value;
  settingsLoaded = true;
}

async function getSetting(key) {
  if (!settingsLoaded) await loadSettingsCache();
  return settingsCache[key] ?? null;
}

async function setSetting(key, value, userId = '') {
  await db.run(
    `INSERT INTO app_settings (key, value, updated_at, updated_by)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_at = excluded.updated_at,
       updated_by = excluded.updated_by`,
    [key, value, new Date().toISOString(), userId]
  );
  settingsCache[key] = value;
}

// ── Entitlements — the single authorization seam (Phase 4A) ───────────
// hasAccess() is the ONLY entitlement check; no scattered isTrial/isPro
// branches in routers. Trial provisioning happens ONLY inside mutation
// handlers (after requireAuthOrReject); GET routes never call
// provisionTrialIfNeeded (Refinement 3 — a plain page view must not start
// the 14-day trial clock).
const TRIAL_DAYS = Number.isFinite(Number(process.env.TRIAL_DAYS)) && Number(process.env.TRIAL_DAYS) > 0
  ? Number(process.env.TRIAL_DAYS)
  : 14;
const TRIAL_MS = TRIAL_DAYS * 24 * 60 * 60 * 1000;

// Dormant grace period after trial expiration (Phase E3). Content remains
// readable but mutations are blocked. Same duration as trial by default.
const DORMANT_DAYS = Number.isFinite(Number(process.env.DORMANT_DAYS)) && Number(process.env.DORMANT_DAYS) > 0
  ? Number(process.env.DORMANT_DAYS)
  : 14;
const DORMANT_MS = DORMANT_DAYS * 24 * 60 * 60 * 1000;

// ── Role model (Phase E2) ──────────────────────────────────────────
// Minimal admin allowlist via env var. Changing admin list requires server restart.
const ADMIN_USER_IDS = new Set(
  (process.env.ADMIN_USER_IDS || '').split(',').map(s => s.trim()).filter(Boolean)
);

function getRole(userId) {
  if (!userId) return 'guest';
  if (ADMIN_USER_IDS.has(userId)) return 'admin';
  return 'app_user';
}

async function requireAdmin(req, res) {
  const userId = getAuthUserId(req);
  if (!userId) {
    res.status(401).json({ error: 'Authentication required' });
    return null;
  }
  if (getRole(userId) !== 'admin') {
    res.status(403).json({ error: 'Admin access required' });
    return null;
  }
  return userId;
}

// Derive effective tier from subscription status (not plan field).
// Trial users have plan='free', status='trial' — using plan would return 'free'.
// During dormant period, returns 'trial' (content remains accessible).
async function getEffectiveTier(userId) {
  const sub = await getSubscription(userId);
  if (!sub) return 'trial';
  if (sub.plan === 'pro' && sub.status === 'active') return 'pro';
  if (sub.status === 'trial') {
    if (!sub.trial_ends_at || Date.parse(sub.trial_ends_at) > Date.now()) {
      return 'trial'; // trial active
    }
    // Trial expired — check dormant grace period
    if (await isInDormantPeriod(sub)) {
      return 'trial'; // dormant grace
    }
  }
  return 'trial'; // fallback (expired/dormant-expired/canceled)
}

// getAuth() is only valid when Clerk middleware is mounted; callers must
// not invoke it in anonymous mode (no CLERK_SECRET_KEY).
function getAuthUserId(req) {
  if (!CLERK_ENABLED) return null;
  const { userId } = getAuth(req) ?? {};
  return userId || null;
}

async function getSubscription(userId) {
  return db.get('SELECT * FROM subscriptions WHERE user_id = ?', [userId]);
}

// Idempotent: an existing row is returned untouched — the trial clock is
// NEVER reset on repeat mutations.
async function provisionTrialIfNeeded(userId) {
  const row = await getSubscription(userId);
  if (row) return row;
  const trialDays = Number(await getSetting('trial_days')) || TRIAL_DAYS;
  const trialMs = trialDays * 24 * 60 * 60 * 1000;
  const trialEndsAt = new Date(Date.now() + trialMs).toISOString();
  await db.run(
    `INSERT INTO subscriptions (user_id, plan, status, trial_ends_at, updated_at)
     VALUES (?, 'free', 'trial', ?, ?)`,
    [userId, trialEndsAt, new Date().toISOString()]
  );
  return getSubscription(userId);
}

// Check if a subscription is in the dormant grace period after trial expiration.
// Returns true if trial has expired but dormant period hasn't.
async function isInDormantPeriod(sub) {
  if (!sub || sub.status !== 'trial' || !sub.trial_ends_at) return false;
  const trialEnd = Date.parse(sub.trial_ends_at);
  if (trialEnd > Date.now()) return false; // trial still active
  const dormantDays = Number(await getSetting('dormant_days')) || DORMANT_DAYS;
  const dormantMs = dormantDays * 24 * 60 * 60 * 1000;
  return Date.now() < trialEnd + dormantMs;
}

async function hasAccess(userId) {
  if (!userId) return false;
  const sub = await getSubscription(userId);
  if (!sub) return false;                           // not provisioned → no custom access
  if (sub.status === 'active' && sub.plan === 'pro') return true;
  if (sub.status === 'trial') {
    if (!sub.trial_ends_at || Date.parse(sub.trial_ends_at) > Date.now()) {
      return true; // trial active
    }
    // Trial expired — check dormant grace period
    if (await isInDormantPeriod(sub)) {
      return true; // dormant grace
    }
  }
  // past_due / canceled / inactive / dormant expired → no custom-content access
  return false;
}

// Mutations only (callers are POST/DELETE custom-content routes). Returns
// { userId, role } on success, null after sending 401/403. Express 5 forwards
// route return values as errors, so failure paths MUST return null (never `res`).
// Stricter than hasAccess(): dormant users can read but NOT write.
async function requireAccessOr403(req, res) {
  const userId = getAuthUserId(req);
  if (!userId) {
    res.status(401).json({ error: 'Authentication required' });
    return null;
  }
  const role = getRole(userId);
  if (role === 'admin') return { userId, role }; // admin bypasses subscription check
  await provisionTrialIfNeeded(userId);
  const sub = await getSubscription(userId);
  // Dormant period: content readable but mutations blocked
  if (await isInDormantPeriod(sub)) {
    res.status(403).json({ error: 'Pro subscription required to create content', requiredPlan: 'pro' });
    return null;
  }
  if (!(await hasAccess(userId))) {
    res.status(403).json({ error: 'Pro subscription required', requiredPlan: 'pro' });
    return null;
  }
  return { userId, role };
}

// Check if a user can access a specific quiz based on its requiredTier.
// Used in GET routes to filter visible content.
async function hasAccessFor(userId, quiz) {
  const role = getRole(userId);
  if (role === 'admin') return true;
  if (quiz?.requiredTier === 'free') return true;
  if (!userId) return false; // guest
  return hasAccess(userId); // trial or pro
}

// Enforce custom quiz count limit (Phase E4.5).
// Returns true if the user can create more, false if limit reached.
async function enforceCustomQuizLimit(userId, role) {
  if (role === 'admin') return true; // admin bypasses count limit
  const maxSetting = await getSetting('max_custom_quizzes');
  const max = Number(maxSetting) || 50;
  const { total } = await db.get(
    `SELECT (
       (SELECT COUNT(*) FROM custom_questions WHERE user_id = ? AND source != 'builtin')
       +
       (SELECT COUNT(*) FROM fill_blank_questions WHERE user_id = ? AND source != 'builtin')
     ) AS total`,
    [userId, userId]
  );
  return total < max;
}

let db;

const DEFAULT_NODE_SLUG = 'javascript';

function parseMcqRow(row) {
  return normalizeMcqToWire(row);
}

function parseFillBlankRow(row) {
  return normalizeFillBlankToWire(row);
}

function normalizeCategorySlug(value) {
  return normalizeSlug(value);
}

function normalizeCategoryLabel(value, slug) {
  const raw = String(value || '').trim();
  if (raw) return raw;
  return String(slug || '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

// Q-C id adoption: clients historically send legacy timestamp ids
// (`String(Date.now())` / `String(Date.now() + Math.random())`); keep any
// non-numeric id (UUIDs, stable slugs) but replace numeric timestamps —
// guaranteed collision-resistant and immune to cross-user REPLACE/overwrite.
const LEGACY_TIMESTAMP_ID = /^\d+(\.\d+)?$/;
function resolveContentId(clientId) {
  if (clientId && !LEGACY_TIMESTAMP_ID.test(String(clientId))) return String(clientId);
  return randomUUID();
}

async function ensureColumn(table, columnName, definition) {
  const info = await db.all(`PRAGMA table_info(${table})`);
  if (info.some((column) => column.name === columnName)) return;
  await db.exec(`ALTER TABLE ${table} ADD COLUMN ${definition}`);
}

async function seedBuiltInQuestions() {
  const mcqCount = await db.get('SELECT COUNT(*) AS count FROM custom_questions WHERE source = ?', ['builtin']);
  if (!mcqCount?.count) {
    const mcqInsert = await db.prepare(
      `INSERT OR IGNORE INTO custom_questions
        (id, category, question, options, correctIndex, explanation, difficulty, node_slug, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const [difficulty, questions] of Object.entries(defaultQuestions)) {
      for (const [index, question] of questions.entries()) {
        await mcqInsert.run(
          `builtin-mcq-${difficulty}-${index}`,
          question.category || 'general',
          JSON.stringify(question.question),
          JSON.stringify(question.options),
          question.correctIndex ?? 0,
          JSON.stringify(question.explanation || ''),
          difficulty,
          DEFAULT_NODE_SLUG,
          'builtin'
        );
      }
    }

    await mcqInsert.finalize();
  }

  const fillCount = await db.get('SELECT COUNT(*) AS count FROM fill_blank_questions WHERE source = ?', ['builtin']);
  if (!fillCount?.count) {
    const fillInsert = await db.prepare(
      `INSERT OR IGNORE INTO fill_blank_questions
        (id, category, difficulty, codeSnippet, instruction, template, answers, wordBank, explanation, node_slug, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const [difficulty, questions] of Object.entries(fillBlankQuestions)) {
      for (const [index, question] of questions.entries()) {
        await fillInsert.run(
          question.id || `builtin-fb-${difficulty}-${index}`,
          question.category || 'general',
          difficulty,
          question.codeSnippet || '',
          typeof question.instruction === 'object' ? JSON.stringify(question.instruction) : question.instruction,
          question.template,
          JSON.stringify(question.answers || []),
          JSON.stringify(question.wordBank || []),
          typeof question.explanation === 'object' ? JSON.stringify(question.explanation) : question.explanation,
          DEFAULT_NODE_SLUG,
          'builtin'
        );
      }
    }

    await fillInsert.finalize();
  }
}

async function seedBuiltInDomain() {
  await db.run(
    `INSERT OR IGNORE INTO domains (slug, label, is_default, user_id, source, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [DEFAULT_NODE_SLUG, 'JavaScript', 1, '', 'builtin', new Date().toISOString()]
  );
}

async function seedBuiltInCategories() {
  const rows = await db.get('SELECT COUNT(*) AS count FROM categories WHERE source = ?', ['builtin']);
  if (rows?.count) return;

  const insert = await db.prepare(
    `INSERT OR IGNORE INTO categories (slug, label, node_slug, source)
     VALUES (?, ?, ?, ?)`
  );

  for (const category of CATEGORIES) {
    await insert.run(
      category,
      normalizeCategoryLabel(category, category),
      DEFAULT_NODE_SLUG,
      'builtin'
    );
  }

  await insert.finalize();
}

async function initializeDB() {
  db = await open({
    filename: process.env.DB_PATH || path.join(__dirname, 'database.sqlite'),
    driver: sqlite3.Database
  });

  await db.exec(`
    CREATE TABLE IF NOT EXISTS custom_questions (
      id TEXT PRIMARY KEY,
      category TEXT,
      question TEXT,
      options TEXT,
      correctIndex INTEGER,
      explanation TEXT,
      difficulty TEXT,
      node_slug TEXT DEFAULT 'javascript',
      source TEXT DEFAULT 'custom'
    );
  `);

  await db.exec(`
    CREATE TABLE IF NOT EXISTS fill_blank_questions (
      id TEXT PRIMARY KEY,
      category TEXT,
      difficulty TEXT,
      codeSnippet TEXT,
      instruction TEXT,
      template TEXT,
      answers TEXT,
      wordBank TEXT,
      explanation TEXT,
      node_slug TEXT DEFAULT 'javascript',
      source TEXT DEFAULT 'custom'
    );
  `);

  await db.exec(`
    CREATE TABLE IF NOT EXISTS quiz_history (
      id TEXT PRIMARY KEY,
      score INTEGER,
      correct INTEGER,
      total INTEGER,
      date TEXT,
      difficulty TEXT,
      category TEXT,
      node_slug TEXT DEFAULT 'javascript'
    );
  `);

  await db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      slug TEXT NOT NULL,
      label TEXT NOT NULL,
      node_slug TEXT NOT NULL,
      source TEXT DEFAULT 'custom',
      PRIMARY KEY (node_slug, slug)
    );
  `);

  await db.exec(`
    CREATE TABLE IF NOT EXISTS domains (
      slug TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 0,
      user_id TEXT DEFAULT '',
      source TEXT DEFAULT 'builtin',
      created_at TEXT
    );
  `);

  await db.exec(`
    CREATE TABLE IF NOT EXISTS subscriptions (
      user_id               TEXT PRIMARY KEY,           -- Clerk userId
      stripe_customer_id    TEXT,
      stripe_subscription_id TEXT,
      plan                  TEXT NOT NULL DEFAULT 'free',   -- 'free'|'pro'
      status                TEXT NOT NULL DEFAULT 'inactive',-- 'trial'|'active'|'past_due'|'canceled'
      trial_ends_at         TEXT,
      current_period_end    TEXT,
      updated_at            TEXT
    );
  `);

  await ensureColumn('custom_questions', 'user_id', "user_id TEXT DEFAULT ''");
  await ensureColumn('fill_blank_questions', 'user_id', "user_id TEXT DEFAULT ''");
  await ensureColumn('categories', 'user_id', "user_id TEXT DEFAULT ''");
  await ensureColumn('custom_questions', 'node_slug', "node_slug TEXT DEFAULT 'javascript'");
  await ensureColumn('custom_questions', 'source', "source TEXT DEFAULT 'custom'");
  await ensureColumn('custom_questions', 'required_tier', "required_tier TEXT DEFAULT 'free'");
  await ensureColumn('fill_blank_questions', 'node_slug', "node_slug TEXT DEFAULT 'javascript'");
  await ensureColumn('fill_blank_questions', 'source', "source TEXT DEFAULT 'custom'");
  await ensureColumn('fill_blank_questions', 'required_tier', "required_tier TEXT DEFAULT 'free'");
  await ensureColumn('quiz_history', 'node_slug', "node_slug TEXT DEFAULT 'javascript'");
  await ensureColumn('quiz_history', 'user_id', "user_id TEXT DEFAULT ''");

  // ── App Settings table (Phase E4.5) ──────────────────────────
  await db.exec(`
    CREATE TABLE IF NOT EXISTS app_settings (
      key        TEXT PRIMARY KEY,
      value      TEXT NOT NULL,
      updated_at TEXT,
      updated_by TEXT DEFAULT ''
    );
  `);

  const defaultSettings = {
    'trial_days':           String(TRIAL_DAYS),
    'dormant_days':         String(DORMANT_DAYS),
    'max_custom_quizzes':   '50',
    'pricing_month_1':      process.env.STRIPE_PRICE_ID || '',
    'pricing_month_2':      '',
    'pricing_month_3':      '',
    'pricing_week_1':       '',
    'pricing_week_2':       '',
    'pricing_week_3':       '',
    'pricing_year_1':       '',
    'pricing_year_2':       '',
    'pricing_year_3':       '',
  };
  for (const [k, v] of Object.entries(defaultSettings)) {
    await db.run(
      `INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`,
      [k, v, new Date().toISOString()]
    );
  }

  // ── Subscription columns (Phase E4.5) ────────────────────────
  await ensureColumn('subscriptions', 'expires_at', "expires_at TEXT");
  await ensureColumn('subscriptions', 'purchase_type', "purchase_type TEXT DEFAULT 'subscription'");
  await ensureColumn('subscriptions', 'paid_at', "paid_at TEXT");

  await seedBuiltInDomain();
  await seedBuiltInCategories();
  await seedBuiltInQuestions();
  await loadSettingsCache();
}

// ── Domains ─────────────────────────────────────────────────────
app.get('/api/domains', async (req, res) => {
  try {
    const rows = await db.all('SELECT * FROM domains ORDER BY is_default DESC, label ASC');
    res.json(rows.map(domainToWire));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/domains', requireAuthOrReject, async (req, res) => {
  try {
    const auth = await requireAccessOr403(req, res);
    if (!auth) return;
    const { userId, role } = auth;
    const body = req.body || {};
    const slug = normalizeSlug(body.slug);
    if (!slug) {
      return res.status(400).json({ error: 'Domain slug is required' });
    }
    const label = String(body.label || '').trim() || normalizeCategoryLabel(body.slug, slug);
    // Builtin content is immutable + public; never let a user's INSERT
    // REPLACE clobber a builtin row. Cross-user REPLACE is also rejected
    // (ownership guard, mirrors categories POST) — unless admin.
    const existingDomain = await db.get('SELECT source, user_id FROM domains WHERE slug = ?', [slug]);
    if (existingDomain?.source === 'builtin' && role !== 'admin') {
      return res.status(409).json({ error: 'Cannot overwrite a built-in domain' });
    }
    if (existingDomain?.user_id && existingDomain.user_id !== userId && role !== 'admin') {
      return res.status(409).json({ error: 'Domain belongs to another user' });
    }
    // User domains are never the default (is_default stays 0).
    const dbDomain = domainToDb({ slug, label, isDefault: false, source: 'custom', userId, createdAt: new Date().toISOString() });
    await db.run(
      `INSERT OR REPLACE INTO domains (slug, label, is_default, user_id, source, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [dbDomain.slug, dbDomain.label, dbDomain.isDefault ? 1 : 0, dbDomain.userId, dbDomain.source, dbDomain.createdAt]
    );
    res.json(domainToWire({ slug, label, is_default: 0, source: 'custom', user_id: userId, created_at: dbDomain.createdAt }));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/domains/:slug', requireAuthOrReject, async (req, res) => {
  try {
    const auth = await requireAccessOr403(req, res);
    if (!auth) return;
    const { userId, role } = auth;
    const slug = normalizeSlug(req.params.slug);
    // Builtin default cannot be deleted (mirrors category ownership rule) — unless admin.
    const existingDomain = await db.get('SELECT source, user_id FROM domains WHERE slug = ?', [slug]);
    if (existingDomain?.source === 'builtin' && role !== 'admin') {
      return res.status(409).json({ error: 'Cannot delete a built-in domain' });
    }
    if (existingDomain?.user_id && existingDomain.user_id !== userId && role !== 'admin') {
      return res.status(409).json({ error: 'Domain belongs to another user' });
    }
    if (role === 'admin') {
      await db.run('DELETE FROM domains WHERE slug = ?', [slug]);
    } else {
      await db.run('DELETE FROM domains WHERE slug = ? AND user_id = ?', [slug, userId]);
    }
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ── Quiz Bank (hierarchical market document) ────────────────────
app.get('/api/quiz-bank/:domainSlug', async (req, res) => {
  try {
    const domainSlug = normalizeSlug(req.params.domainSlug);
    const sourceParam = req.query.source || 'builtin';
    const userId = getAuthUserId(req);
    const hasCustomAccess = Boolean(userId) && (await hasAccess(userId));

    const domainRow = await db.get('SELECT * FROM domains WHERE slug = ?', [domainSlug]);
    if (!domainRow) {
      return res.status(404).json({ error: 'Domain not found' });
    }

    const params = [];
    const clauses = [];

    if (sourceParam === 'builtin') {
      clauses.push('source = ?');
      params.push('builtin');
    } else if (sourceParam === 'all') {
      if (hasCustomAccess) {
        clauses.push('(source = ? OR user_id = ?)');
        params.push('builtin', userId);
      } else {
        clauses.push('source = ?');
        params.push('builtin');
      }
    } else {
      // source=custom (default) — auth-scoped (Refinement 1)
      if (hasCustomAccess) {
        clauses.push('source = ? AND user_id = ?');
        params.push('custom', userId);
      } else {
        clauses.push('source = ?');
        params.push('builtin');
      }
    }

    if (domainSlug) {
      clauses.push('node_slug = ?');
      params.push(domainSlug);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

    const [categories, mcqRows, fillRows] = await Promise.all([
      db.all(`SELECT * FROM categories ${where} ORDER BY label ASC`, params),
      db.all(`SELECT * FROM custom_questions ${where} ORDER BY id ASC`, params),
      db.all(`SELECT * FROM fill_blank_questions ${where} ORDER BY id ASC`, params),
    ]);

    const allQuizzes = [
      ...mcqRows.map(normalizeMcqToWire),
      ...fillRows.map(normalizeFillBlankToWire),
    ];
    // Filter by requiredTier and user role (Phase E2.4)
    const visibleQuizzes = allQuizzes.filter(q => hasAccessFor(userId, q));

    const doc = buildQuizBankDocument({
      domain: domainToWire(domainRow),
      categories: categories.map(categoryToWire),
      quizzes: visibleQuizzes,
    });
    res.json(doc);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ── Categories ──────────────────────────────────────────────────
app.get('/api/categories', async (req, res) => {
  try {
    const nodeSlug = normalizeSlug(req.query.domainSlug || req.query.nodeSlug || req.query.node_slug);
    const requestedSource = req.query.source || 'custom';
    const userId = getAuthUserId(req);
    const hasCustomAccess = Boolean(userId) && (await hasAccess(userId));

    const params = [];
    const clauses = [];

    if (requestedSource === 'builtin') {
      clauses.push('source = ?');
      params.push('builtin');
    } else if (requestedSource === 'all') {
      if (hasCustomAccess) {
        clauses.push('(source = ? OR user_id = ?)');
        params.push('builtin', userId);
      } else {
        clauses.push('source = ?');
        params.push('builtin');
      }
    } else {
      // source=custom (default) — auth-scoped (Refinement 1)
      if (hasCustomAccess) {
        clauses.push('source = ? AND user_id = ?');
        params.push('custom', userId);
      } else {
        clauses.push('source = ?');
        params.push('builtin');
      }
    }

    if (nodeSlug) {
      clauses.push('node_slug = ?');
      params.push(nodeSlug);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = await db.all(`SELECT * FROM categories ${where} ORDER BY label ASC`, params);
    res.json(rows.map(categoryToWire));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/categories', requireAuthOrReject, async (req, res) => {
  try {
    const auth = await requireAccessOr403(req, res);
    if (!auth) return;
    const { userId, role } = auth;
    const body = req.body || {};
    const slug = normalizeCategorySlug(body.slug);
    const label = normalizeCategoryLabel(body.label, slug);
    const nodeSlug = normalizeSlug(body.domainSlug || body.nodeSlug || body.node_slug);
    const source = body.source || 'custom';

// Builtin content is immutable + public; never let a user's INSERT
    // REPLACE clobber a builtin row (would make it invisible to everyone).
    // Cross-user REPLACE is also rejected — a user must not overwrite rows
    // owned by someone else (ownership guard) — unless admin.
    const existingCategory = await db.get('SELECT source, user_id FROM categories WHERE node_slug = ? AND slug = ?', [nodeSlug, slug]);
    if (existingCategory?.source === 'builtin' && role !== 'admin') {
      return res.status(409).json({ error: 'Cannot overwrite a built-in category' });
    }
    if (existingCategory?.user_id && existingCategory.user_id !== userId && role !== 'admin') {
      return res.status(409).json({ error: 'Category belongs to another user' });
    }

    const dbCategory = categoryToDb({ slug, label, domainSlug: nodeSlug, source, userId });
    await db.run(
      `INSERT OR REPLACE INTO categories (slug, label, node_slug, source, user_id)
       VALUES (?, ?, ?, ?, ?)`,
      [dbCategory.slug, dbCategory.label, dbCategory.domainSlug, dbCategory.source, dbCategory.userId]
    );

    res.json(categoryToWire({ slug, label, node_slug: nodeSlug, source, user_id: userId, is_default: 0 }));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/categories/:slug', requireAuthOrReject, async (req, res) => {
  try {
    const auth = await requireAccessOr403(req, res);
    if (!auth) return;
    const { userId, role } = auth;
    const slug = normalizeCategorySlug(req.params.slug);
    const nodeSlug = normalizeSlug(req.query.domainSlug || req.query.nodeSlug || req.query.node_slug);
    if (role === 'admin') {
      await db.run('DELETE FROM categories WHERE slug = ? AND node_slug = ?', [slug, nodeSlug]);
    } else {
      await db.run('DELETE FROM categories WHERE slug = ? AND node_slug = ? AND user_id = ?', [slug, nodeSlug, userId]);
    }
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/questions', async (req, res) => {
  try {
    const nodeSlug = normalizeSlug(req.query.domainSlug || req.query.nodeSlug || req.query.node_slug);
    const requestedSource = req.query.source || 'custom';
    const userId = getAuthUserId(req);
    const hasCustomAccess = Boolean(userId) && (await hasAccess(userId));

    const params = [];
    const clauses = [];

    if (requestedSource === 'builtin') {
      clauses.push('source = ?');
      params.push('builtin');
    } else if (requestedSource === 'all') {
      if (hasCustomAccess) {
        clauses.push('(source = ? OR user_id = ?)');
        params.push('builtin', userId);
      } else {
        clauses.push('source = ?');
        params.push('builtin');
      }
    } else {
      // source=custom (default) — auth-scoped (Refinement 1)
      if (hasCustomAccess) {
        clauses.push('source = ? AND user_id = ?');
        params.push('custom', userId);
      } else {
        clauses.push('source = ?');
        params.push('builtin');
      }
    }

    if (nodeSlug) {
      clauses.push('node_slug = ?');
      params.push(nodeSlug);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = await db.all(`SELECT * FROM custom_questions ${where} ORDER BY id ASC`, params);
    const questions = rows.map(parseMcqRow);
    // Filter by requiredTier and user role (Phase E2.4)
    const visible = questions.filter(q => hasAccessFor(userId, q));
    res.json(visible);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/questions', requireAuthOrReject, async (req, res) => {
  try {
    const auth = await requireAccessOr403(req, res);
    if (!auth) return;
    const { userId, role } = auth;
    // Enforce custom quiz count limit.
    if (!(await enforceCustomQuizLimit(userId, role))) {
      const maxSetting = await getSetting('max_custom_quizzes');
      return res.status(403).json({
        error: 'Custom quiz limit reached',
        limit: Number(maxSetting) || 50,
      });
    }
    const q = req.body;
    const nodeSlug = normalizeSlug(q.nodeSlug || q.node_slug);
    const source = q.source || 'custom';
    let id = resolveContentId(q.id);
    // Builtin content is immutable + public; never let a user's INSERT
    // REPLACE clobber a builtin row (would make it invisible to everyone).
    // Cross-user REPLACE is also rejected — a user must not overwrite rows
    // owned by someone else (id-collision / ownership guard) — unless admin.
    const existing = await db.get('SELECT source, user_id FROM custom_questions WHERE id = ?', [id]);
    if (existing?.source === 'builtin' && role !== 'admin') {
      id = randomUUID();
    } else if (existing?.user_id && existing.user_id !== userId && role !== 'admin') {
      return res.status(409).json({ error: 'Question belongs to another user' });
    }
    const canon = parseQuizFromWire({ ...q, type: 'mcq' });
    // Admin can set requiredTier; app_user gets tier from subscription status
    const requiredTier = role === 'admin'
      ? (q.requiredTier || 'free')
      : await getEffectiveTier(userId);
    const dbShape = quizToDb({ ...canon, id, domainSlug: nodeSlug, source, userId, requiredTier });
    await db.run(
      `INSERT OR REPLACE INTO custom_questions (${dbShape.columns.join(', ')})
       VALUES (${dbShape.columns.map(() => '?').join(', ')})`,
      dbShape.values
    );
    res.json({ success: true, id });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/questions/:id', requireAuthOrReject, async (req, res) => {
  try {
    const auth = await requireAccessOr403(req, res);
    if (!auth) return;
    const { userId, role } = auth;
    if (role === 'admin') {
      await db.run('DELETE FROM custom_questions WHERE id = ?', [req.params.id]);
    } else {
      await db.run('DELETE FROM custom_questions WHERE id = ? AND user_id = ?', [req.params.id, userId]);
    }
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ── Fill-Blank Questions ────────────────────────────────────────
app.get('/api/fill-blank-questions', async (req, res) => {
  try {
    const nodeSlug = normalizeSlug(req.query.domainSlug || req.query.nodeSlug || req.query.node_slug);
    const requestedSource = req.query.source || 'custom';
    const userId = getAuthUserId(req);
    const hasCustomAccess = Boolean(userId) && (await hasAccess(userId));

    const params = [];
    const clauses = [];

    if (requestedSource === 'builtin') {
      clauses.push('source = ?');
      params.push('builtin');
    } else if (requestedSource === 'all') {
      if (hasCustomAccess) {
        clauses.push('(source = ? OR user_id = ?)');
        params.push('builtin', userId);
      } else {
        clauses.push('source = ?');
        params.push('builtin');
      }
    } else {
      // source=custom (default) — auth-scoped (Refinement 1)
      if (hasCustomAccess) {
        clauses.push('source = ? AND user_id = ?');
        params.push('custom', userId);
      } else {
        clauses.push('source = ?');
        params.push('builtin');
      }
    }

    if (nodeSlug) {
      clauses.push('node_slug = ?');
      params.push(nodeSlug);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = await db.all(`SELECT * FROM fill_blank_questions ${where} ORDER BY id ASC`, params);
    const questions = rows.map(parseFillBlankRow);
    // Filter by requiredTier and user role (Phase E2.4)
    const visible = questions.filter(q => hasAccessFor(userId, q));
    res.json(visible);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/fill-blank-questions', requireAuthOrReject, async (req, res) => {
  try {
    const auth = await requireAccessOr403(req, res);
    if (!auth) return;
    const { userId, role } = auth;
    // Enforce custom quiz count limit.
    if (!(await enforceCustomQuizLimit(userId, role))) {
      const maxSetting = await getSetting('max_custom_quizzes');
      return res.status(403).json({
        error: 'Custom quiz limit reached',
        limit: Number(maxSetting) || 50,
      });
    }
    const q = req.body;
    let id = resolveContentId(q.id);
    // Builtin content is immutable + public; never let a user's INSERT
    // REPLACE clobber a builtin row (would make it invisible to everyone).
    // Cross-user REPLACE is also rejected — a user must not overwrite rows
    // owned by someone else (id-collision / ownership guard) — unless admin.
    const existing = await db.get('SELECT source, user_id FROM fill_blank_questions WHERE id = ?', [id]);
    if (existing?.source === 'builtin' && role !== 'admin') {
      id = randomUUID();
    } else if (existing?.user_id && existing.user_id !== userId && role !== 'admin') {
      return res.status(409).json({ error: 'Question belongs to another user' });
    }
    const nodeSlug = normalizeSlug(q.nodeSlug || q.node_slug);
    const source = q.source || 'custom';
    const canon = parseQuizFromWire({ ...q, type: 'fill-blank' });
    // Admin can set requiredTier; app_user gets tier from subscription status
    const requiredTier = role === 'admin'
      ? (q.requiredTier || 'free')
      : await getEffectiveTier(userId);
    const dbShape = quizToDb({ ...canon, id, domainSlug: nodeSlug, source, userId, requiredTier });
    await db.run(
      `INSERT OR REPLACE INTO fill_blank_questions (${dbShape.columns.join(', ')})
       VALUES (${dbShape.values.map(() => '?').join(', ')})`,
      dbShape.values
    );
    res.json({ success: true, id });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/fill-blank-questions/:id', requireAuthOrReject, async (req, res) => {
  try {
    const auth = await requireAccessOr403(req, res);
    if (!auth) return;
    const { userId, role } = auth;
    if (role === 'admin') {
      await db.run('DELETE FROM fill_blank_questions WHERE id = ?', [req.params.id]);
    } else {
      await db.run('DELETE FROM fill_blank_questions WHERE id = ? AND user_id = ?', [req.params.id, userId]);
    }
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
// ────────────────────────────────────────────────────────────────

app.get('/api/history', requireAuthOrReject, async (req, res) => {
  try {
    const { userId } = getAuth(req) ?? {};
    const history = await db.all('SELECT * FROM quiz_history WHERE user_id = ? ORDER BY date DESC LIMIT 50', [userId]);
    res.json(history.map(historyToWire));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/history', requireAuthOrReject, async (req, res) => {
  try {
    const h = req.body;
    const { userId } = getAuth(req) ?? {};
    const dbFields = historyToDb({ ...h, nodeSlug: h.nodeSlug || h.node_slug });
    await db.run(
      `INSERT INTO quiz_history (id, score, correct, total, date, difficulty, category, node_slug, user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        h.id || String(Date.now()),
        h.score,
        h.correct,
        h.total,
        h.date || new Date().toISOString(),
        dbFields.difficulty,
        dbFields.category,
        dbFields.node_slug,
        userId
      ]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ── Subscriptions (Phase 4B) ──────────────────────────────────────

// GET /api/subscriptions — current subscription status (read-only, no side effects).
app.get('/api/subscriptions', requireAuthOrReject, async (req, res) => {
  try {
    const { userId } = getAuth(req) ?? {};
    const sub = await getSubscription(userId);
    if (!sub) {
      return res.json({
        plan: 'free',
        status: null,
        expires_at: null,
        purchase_type: null,
        isCustomContentAllowed: false,
      });
    }
    res.json({
      plan: sub.plan,
      status: sub.status,
      trial_ends_at: sub.trial_ends_at,
      current_period_end: sub.current_period_end,
      expires_at: sub.expires_at,
      purchase_type: sub.purchase_type,
      isCustomContentAllowed: await hasAccess(userId),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ── Admin Settings API (Phase E4.5) ────────────────────────────
app.get('/api/admin/settings', requireAuthOrReject, async (req, res) => {
  try {
    const userId = await requireAdmin(req, res);
    if (!userId) return;
    if (!settingsLoaded) await loadSettingsCache();
    res.json(settingsCache);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/admin/settings', requireAuthOrReject, async (req, res) => {
  try {
    const userId = await requireAdmin(req, res);
    if (!userId) return;
    const updates = req.body;
    if (!updates || typeof updates !== 'object') {
      return res.status(400).json({ error: 'Request body must be a JSON object' });
    }
    const allowed = new Set([
      'trial_days', 'dormant_days', 'max_custom_quizzes',
      'pricing_month_1', 'pricing_month_2', 'pricing_month_3',
      'pricing_week_1', 'pricing_week_2', 'pricing_week_3',
      'pricing_year_1', 'pricing_year_2', 'pricing_year_3',
    ]);
    const applied = {};
    for (const [k, v] of Object.entries(updates)) {
      if (!allowed.has(k)) continue;
      await setSetting(k, String(v), userId);
      applied[k] = String(v);
    }
    res.json({ success: true, applied });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/subscriptions/checkout — create Stripe Checkout session (Refinement 2: gated by key presence).
app.post('/api/subscriptions/checkout', requireAuthOrReject, async (req, res) => {
  if (!STRIPE_ENABLED || !stripe) {
    return res.status(503).json({ error: 'Billing is not configured' });
  }
  try {
    const { userId } = getAuth(req) ?? {};

    // Resolve priceId from periodId (default: 'month_1').
    const periodId = req.body.periodId || 'month_1';
    const settingKey = `pricing_${periodId}`;
    let priceId = await getSetting(settingKey);
    if (!priceId) {
      priceId = periodId === 'month_1' ? STRIPE_PRICE_ID_FALLBACK : '';
    }
    if (!priceId) {
      return res.status(400).json({ error: `No price configured for period: ${periodId}` });
    }

    // Find or create Stripe Customer (keyed by userId in metadata).
    let customer;
    const existing = await stripe.customers.search({
      query: `metadata["userId"]:"${userId}"`,
    });
    if (existing.data.length > 0) {
      customer = existing.data[0];
    } else {
      customer = await stripe.customers.create({
        metadata: { userId },
      });
    }

    // Persist stripe_customer_id on the subscriptions row.
    await db.run(
      `INSERT INTO subscriptions (user_id, stripe_customer_id, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         stripe_customer_id = COALESCE(excluded.stripe_customer_id, stripe_customer_id),
         updated_at = excluded.updated_at`,
      [userId, customer.id, new Date().toISOString()]
    );

    // Create Checkout Session with resolved priceId.
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customer.id,
      client_reference_id: userId,
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${CLIENT_ORIGIN || req.headers.origin}/settings?checkout=success`,
      cancel_url: `${CLIENT_ORIGIN || req.headers.origin}/settings?checkout=cancel`,
      subscription_data: {
        metadata: { userId },
      },
    });

    res.json({ url: session.url });
  } catch (error) {
    console.error('Checkout session error:', error.message);
    res.status(500).json({ error: 'Failed to create checkout session' });
  }
});

app.get('/health', async (req, res) => {
  try {
    await db.get('SELECT 1');
    res.json({ status: 'ok', db: 'connected' });
  } catch (error) {
    res.status(503).json({ status: 'error', db: 'unreachable' });
  }
});

// Static frontend (built dist/) + SPA fallback for client-side routing.
const distDir = path.join(__dirname, 'dist');
app.use(express.static(distDir));
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
  res.sendFile(path.join(distDir, 'index.html'));
});

initializeDB().then(() => {
  const port = Number(process.env.PORT || 3001);
  const host = process.env.HOST || '127.0.0.1';
  app.listen(port, host, () => {
    console.log(`Backend server running on http://${host}:${port}`);
  });
}).catch(console.error);

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { open } from 'sqlite';
import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import { defaultQuestions, CATEGORIES } from './src/lib/quizData.js';
import { fillBlankQuestions } from './src/lib/fillBlankData.js';
import compression from 'compression';
import { clerkMiddleware, requireAuth, getAuth } from '@clerk/express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());
app.use(compression());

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

let db;

const DEFAULT_NODE_SLUG = 'javascript';

function normalizeNodeSlug(value) {
  return String(value || DEFAULT_NODE_SLUG)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || DEFAULT_NODE_SLUG;
}

function tryParse(value) {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function parseMcqRow(row) {
  return {
    ...row,
    question: tryParse(row.question),
    options: tryParse(row.options),
    explanation: tryParse(row.explanation),
    source: row.source || 'custom',
    node_slug: row.node_slug || DEFAULT_NODE_SLUG,
    isBuiltIn: row.source === 'builtin',
    type: 'mcq',
  };
}

function parseFillBlankRow(row) {
  return {
    ...row,
    instruction: tryParse(row.instruction),
    answers: tryParse(row.answers),
    wordBank: tryParse(row.wordBank),
    explanation: tryParse(row.explanation),
    source: row.source || 'custom',
    node_slug: row.node_slug || DEFAULT_NODE_SLUG,
    isBuiltIn: row.source === 'builtin',
    type: 'fill-blank',
  };
}

function normalizeCategorySlug(value) {
  return normalizeNodeSlug(value);
}

function normalizeCategoryLabel(value, slug) {
  const raw = String(value || '').trim();
  if (raw) return raw;
  return String(slug || '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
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

  await ensureColumn('custom_questions', 'node_slug', "node_slug TEXT DEFAULT 'javascript'");
  await ensureColumn('custom_questions', 'source', "source TEXT DEFAULT 'custom'");
  await ensureColumn('fill_blank_questions', 'node_slug', "node_slug TEXT DEFAULT 'javascript'");
  await ensureColumn('fill_blank_questions', 'source', "source TEXT DEFAULT 'custom'");
  await ensureColumn('quiz_history', 'node_slug', "node_slug TEXT DEFAULT 'javascript'");
  await ensureColumn('quiz_history', 'user_id', "user_id TEXT DEFAULT ''");

  await seedBuiltInCategories();
  await seedBuiltInQuestions();
}

app.get('/api/categories', async (req, res) => {
  try {
    const nodeSlug = normalizeNodeSlug(req.query.nodeSlug || req.query.node_slug);
    const source = req.query.source || 'custom';
    const params = [];
    const clauses = [];

    if (source !== 'all') {
      clauses.push('source = ?');
      params.push(source);
    }
    if (nodeSlug) {
      clauses.push('node_slug = ?');
      params.push(nodeSlug);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = await db.all(`SELECT * FROM categories ${where} ORDER BY label ASC`, params);
    res.json(rows.map((row) => ({
      ...row,
      slug: row.slug,
      label: row.label,
      node_slug: row.node_slug,
      source: row.source || 'custom',
      isBuiltIn: row.source === 'builtin',
    })));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/categories', requireAuthOrReject, async (req, res) => {
  try {
    const body = req.body || {};
    const slug = normalizeCategorySlug(body.slug);
    const label = normalizeCategoryLabel(body.label, slug);
    const nodeSlug = normalizeNodeSlug(body.nodeSlug || body.node_slug);
    const source = body.source || 'custom';

    await db.run(
      `INSERT OR REPLACE INTO categories (slug, label, node_slug, source)
       VALUES (?, ?, ?, ?)`,
      [slug, label, nodeSlug, source]
    );

    res.json({ success: true, slug, label, node_slug: nodeSlug, source });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/categories/:slug', requireAuthOrReject, async (req, res) => {
  try {
    const slug = normalizeCategorySlug(req.params.slug);
    const nodeSlug = normalizeNodeSlug(req.query.nodeSlug || req.query.node_slug);
    await db.run('DELETE FROM categories WHERE slug = ? AND node_slug = ?', [slug, nodeSlug]);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/questions', async (req, res) => {
  try {
    const nodeSlug = normalizeNodeSlug(req.query.nodeSlug || req.query.node_slug);
    const source = req.query.source || 'custom';
    const params = [];
    const clauses = [];

    if (source !== 'all') {
      clauses.push('source = ?');
      params.push(source);
    }

    if (nodeSlug) {
      clauses.push('node_slug = ?');
      params.push(nodeSlug);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = await db.all(`SELECT * FROM custom_questions ${where} ORDER BY id ASC`, params);
    const questions = rows.map(parseMcqRow);
    res.json(questions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/questions', requireAuthOrReject, async (req, res) => {
  try {
    const q = req.body;
    const nodeSlug = normalizeNodeSlug(q.nodeSlug || q.node_slug);
    const source = q.source || 'custom';
    await db.run(
      `INSERT OR REPLACE INTO custom_questions
        (id, category, question, options, correctIndex, explanation, difficulty, node_slug, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        q.id || String(Date.now()),
        q.category,
        JSON.stringify(q.question),
        JSON.stringify(q.options),
        q.correctIndex,
        JSON.stringify(q.explanation),
        q.difficulty,
        nodeSlug,
        source
      ]
    );
    res.json({ success: true, id: q.id });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/questions/:id', requireAuthOrReject, async (req, res) => {
  try {
    await db.run('DELETE FROM custom_questions WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ── Fill-Blank Questions ────────────────────────────────────────
app.get('/api/fill-blank-questions', async (req, res) => {
  try {
    const nodeSlug = normalizeNodeSlug(req.query.nodeSlug || req.query.node_slug);
    const source = req.query.source || 'custom';
    const params = [];
    const clauses = [];

    if (source !== 'all') {
      clauses.push('source = ?');
      params.push(source);
    }
    if (nodeSlug) {
      clauses.push('node_slug = ?');
      params.push(nodeSlug);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = await db.all(`SELECT * FROM fill_blank_questions ${where} ORDER BY id ASC`, params);
    const questions = rows.map(parseFillBlankRow);
    res.json(questions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/fill-blank-questions', requireAuthOrReject, async (req, res) => {
  try {
    const q = req.body;
    const id = q.id || String(Date.now() + Math.random());
    const nodeSlug = normalizeNodeSlug(q.nodeSlug || q.node_slug);
    const source = q.source || 'custom';
    await db.run(
      `INSERT OR REPLACE INTO fill_blank_questions
       (id, category, difficulty, codeSnippet, instruction, template, answers, wordBank, explanation, node_slug, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        q.category || 'general',
        q.difficulty || 'beginner',
        q.codeSnippet || '',
        typeof q.instruction === 'object' ? JSON.stringify(q.instruction) : q.instruction,
        q.template,
        JSON.stringify(q.answers),
        JSON.stringify(q.wordBank),
        typeof q.explanation === 'object' ? JSON.stringify(q.explanation) : q.explanation,
        nodeSlug,
        source,
      ]
    );
    res.json({ success: true, id });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/fill-blank-questions/:id', requireAuthOrReject, async (req, res) => {
  try {
    await db.run('DELETE FROM fill_blank_questions WHERE id = ?', [req.params.id]);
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
    res.json(history);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/history', requireAuthOrReject, async (req, res) => {
  try {
    const h = req.body;
    const { userId } = getAuth(req) ?? {};
    await db.run(
      `INSERT INTO quiz_history (id, score, correct, total, date, difficulty, category, node_slug, user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        h.id || String(Date.now()),
        h.score,
        h.correct,
        h.total,
        h.date || new Date().toISOString(),
        h.difficulty,
        h.category,
        normalizeNodeSlug(h.nodeSlug || h.node_slug),
        userId
      ]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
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

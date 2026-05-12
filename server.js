import express from 'express';
import cors from 'cors';
import { open } from 'sqlite';
import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

let db;
async function initializeDB() {
  db = await open({
    filename: path.join(__dirname, 'database.sqlite'),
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
      difficulty TEXT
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
      explanation TEXT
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
      category TEXT
    );
  `);
}

app.get('/api/questions', async (req, res) => {
  try {
    const rows = await db.all('SELECT * FROM custom_questions');
    // Parse json fields
    const questions = rows.map(r => ({
      ...r,
      question: JSON.parse(r.question),
      options: JSON.parse(r.options),
      explanation: JSON.parse(r.explanation)
    }));
    res.json(questions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/questions', async (req, res) => {
  try {
    const q = req.body;
    await db.run(
      `INSERT INTO custom_questions (id, category, question, options, correctIndex, explanation, difficulty)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        q.id || String(Date.now()),
        q.category,
        JSON.stringify(q.question),
        JSON.stringify(q.options),
        q.correctIndex,
        JSON.stringify(q.explanation),
        q.difficulty
      ]
    );
    res.json({ success: true, id: q.id });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/questions/:id', async (req, res) => {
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
    const rows = await db.all('SELECT * FROM fill_blank_questions');
    const questions = rows.map(r => ({
      ...r,
      instruction: tryParse(r.instruction),
      answers: JSON.parse(r.answers),
      wordBank: JSON.parse(r.wordBank),
      explanation: tryParse(r.explanation),
    }));
    res.json(questions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

function tryParse(val) {
  try { return JSON.parse(val); } catch { return val; }
}

app.post('/api/fill-blank-questions', async (req, res) => {
  try {
    const q = req.body;
    const id = q.id || String(Date.now() + Math.random());
    await db.run(
      `INSERT OR REPLACE INTO fill_blank_questions
       (id, category, difficulty, codeSnippet, instruction, template, answers, wordBank, explanation)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
      ]
    );
    res.json({ success: true, id });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/fill-blank-questions/:id', async (req, res) => {
  try {
    await db.run('DELETE FROM fill_blank_questions WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
// ────────────────────────────────────────────────────────────────

app.get('/api/history', async (req, res) => {
  try {
    const history = await db.all('SELECT * FROM quiz_history ORDER BY date DESC LIMIT 50');
    res.json(history);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/history', async (req, res) => {
  try {
    const h = req.body;
    await db.run(
      `INSERT INTO quiz_history (id, score, correct, total, date, difficulty, category)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        h.id || String(Date.now()),
        h.score,
        h.correct,
        h.total,
        h.date || new Date().toISOString(),
        h.difficulty,
        h.category
      ]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

initializeDB().then(() => {
  app.listen(3001, () => {
    console.log('Backend server running on http://localhost:3001');
  });
}).catch(console.error);

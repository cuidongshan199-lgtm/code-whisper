import express from 'express'
import cors from 'cors'
import Database from 'better-sqlite3'
import { reviewCode } from './mimo.js'
import { handleWebhook, githubClient } from './webhook.js'

const app = express()
app.use(cors())
app.use(express.json({ limit: '5mb' }))

const db = new Database('reviews.db')
db.exec(`
  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL,
    language TEXT DEFAULT 'auto',
    filename TEXT DEFAULT '',
    review TEXT NOT NULL,
    score INTEGER DEFAULT 0,
    issues_found INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`)

app.post('/api/review', async (req, res) => {
  try {
    const { code, language = 'auto', filename = '' } = req.body
    if (!code || code.trim().length === 0) {
      res.status(400).json({ error: '代码不能为空' })
      return
    }
    const review = await reviewCode(code, language, filename)
    const scoreMatch = review.match(/综合评分[：:]\s*(\d+)/)
    const issuesMatch = review.match(/问题数量[：:]\s*(\d+)/)
    const score = scoreMatch ? parseInt(scoreMatch[1]) : 0
    const issuesFound = issuesMatch ? parseInt(issuesMatch[1]) : 0

    const stmt = db.prepare(
      'INSERT INTO reviews (code, language, filename, review, score, issues_found) VALUES (?, ?, ?, ?, ?, ?)'
    )
    stmt.run(code.slice(0, 50000), language, filename, review, score, issuesFound)

    res.json({ review, score, issuesFound })
  } catch (err: any) {
    console.error('Review error:', err)
    res.status(500).json({ error: err.message || 'Review failed' })
  }
})

app.get('/api/history', (_req, res) => {
  const rows = db.prepare(
    'SELECT id, language, filename, score, issues_found, created_at, substr(code, 1, 200) as preview FROM reviews ORDER BY created_at DESC LIMIT 50'
  ).all()
  res.json(rows)
})

app.get('/api/review/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM reviews WHERE id = ?').get(req.params.id)
  if (!row) { res.status(404).json({ error: 'Not found' }); return }
  res.json(row)
})

app.delete('/api/review/:id', (req, res) => {
  db.prepare('DELETE FROM reviews WHERE id = ?').run(req.params.id)
  res.json({ ok: true })
})

app.post('/api/webhook', handleWebhook)

app.post('/api/create-pr', async (req, res) => {
  try {
    const { owner, repo, branch, title, files } = req.body
    if (!owner || !repo || !files) {
      res.status(400).json({ error: 'Missing required fields' })
      return
    }
    const pr = await githubClient.createPR(owner, repo, branch, title, files)
    res.json(pr)
  } catch (err: any) {
    res.status(500).json({ error: err.message })
  }
})

app.get('/api/health', (_req, res) => res.json({ status: 'ok', model: 'MiMo-V2.5-Pro' }))

const PORT = process.env.PORT || 3001
app.listen(PORT, () => console.log(`Code Whisper server running on http://localhost:${PORT}`))

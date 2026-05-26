import { useState, useEffect, useCallback } from 'react'

interface ReviewRecord {
  id: number
  language: string
  filename: string
  score: number
  issues_found: number
  created_at: string
  preview: string
}

const LANGUAGES = [
  'auto', 'typescript', 'javascript', 'python', 'go', 'rust',
  'java', 'c', 'cpp', 'csharp', 'ruby', 'php', 'swift', 'kotlin', 'sql', 'html', 'css'
]

export default function App() {
  const [code, setCode] = useState(() => localStorage.getItem('cw_code') || '')
  const [language, setLanguage] = useState('auto')
  const [filename, setFilename] = useState('')
  const [review, setReview] = useState('')
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState<ReviewRecord[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [toast, setToast] = useState('')

  useEffect(() => { localStorage.setItem('cw_code', code) }, [code])
  useEffect(() => { loadHistory() }, [])

  const loadHistory = async () => {
    try {
      const res = await fetch('/api/history')
      setHistory(await res.json())
    } catch {}
  }

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 2000) }

  const handleReview = async () => {
    if (!code.trim()) return
    setLoading(true)
    setReview('')
    try {
      const res = await fetch('/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, language, filename })
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)
      setReview(data.review)
      await loadHistory()
      showToast('审查完成')
    } catch (err: any) {
      setReview(`## 错误\n\n${err.message}`)
      showToast('审查失败')
    }
    setLoading(false)
  }

  const handlePaste = useCallback(async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (text) { setCode(text); showToast('已粘贴剪贴板内容') }
    } catch {
      showToast('无法读取剪贴板，请手动粘贴')
    }
  }, [])

  const handleLoadReview = async (id: number) => {
    setSelectedId(id)
    try {
      const res = await fetch(`/api/review/${id}`)
      const data = await res.json()
      if (data.code) setCode(data.code)
      if (data.review) setReview(data.review)
      if (data.language) setLanguage(data.language)
      if (data.filename) setFilename(data.filename)
    } catch {}
  }

  const handleDelete = async (id: number) => {
    await fetch(`/api/review/${id}`, { method: 'DELETE' })
    if (selectedId === id) { setSelectedId(null); setReview('') }
    await loadHistory()
    showToast('已删除')
  }

  const handleClear = () => { setCode(''); setReview(''); setSelectedId(null) }
  const handleDemoCode = () => {
    setCode(`// User authentication middleware
const authenticateUser = async (req, res, next) => {
  const token = req.headers['authorization']

  if (!token) {
    return res.status(401).json({ error: 'No token provided' })
  }

  const user = await db.users.findOne({ token: token })
  console.log('User authenticated:', user.email)

  if (user.role == 'admin') {
    req.isAdmin = true
    req.permissions = ['read', 'write', 'delete']
  }

  // TODO: Add rate limiting

  next()
}`)
    setLanguage('javascript')
    setFilename('auth-middleware.js')
  }

  const scoreClass = (s: number) => s >= 7 ? 'high' : s >= 4 ? 'medium' : 'low'

  const renderReview = (text: string) => {
    const lines = text.split('\n')
    return lines.map((line, i) => {
      if (line.startsWith('## ')) return `<h2>${line.slice(3)}</h2>`
      if (line.startsWith('### ')) return `<h3>${line.slice(4)}</h3>`
      if (line.startsWith('- ')) return `<li>${escapeHtml(line.slice(2))}</li>`
      if (line.startsWith('> ')) return `<blockquote>${escapeHtml(line.slice(2))}</blockquote>`
      if (line.startsWith('```')) return ''
      if (line.trim() === '') return '<br/>'
      return escapeHtml(line)
    }).join('\n')
  }

  return (
    <>
      <div className="header">
        <h1>Code Whisper</h1>
        <span className="badge">MiMo AI</span>
        <span style={{ fontSize: 13, color: '#8b949e', marginLeft: 'auto' }}>
          AI 代码审查 + 自动修复流水线
        </span>
      </div>

      <div className="editor-panel">
        <div>
          <div className="toolbar">
            <select value={language} onChange={e => setLanguage(e.target.value)}>
              {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
            </select>
            <input
              className="file-input"
              type="text"
              placeholder="文件名 (可选)"
              value={filename}
              onChange={e => setFilename(e.target.value)}
            />
            <button className="btn btn-ghost" onClick={handlePaste}>粘贴</button>
            <button className="btn btn-ghost" onClick={handleDemoCode}>示例</button>
            <button className="btn btn-ghost" onClick={handleClear}>清空</button>
          </div>
          <textarea
            className="code-input"
            value={code}
            onChange={e => setCode(e.target.value)}
            placeholder="在此粘贴代码，然后点击「开始审查」..."
            spellCheck={false}
          />
          <div style={{ marginTop: 12 }}>
            <button className="btn btn-primary" onClick={handleReview} disabled={loading || !code.trim()}>
              {loading ? '审查中...' : '开始审查'}
            </button>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <span>审查结果</span>
            {!loading && !review && <span style={{ color: '#484f58', fontWeight: 400 }}>等待提交代码</span>}
          </div>
          <div className="panel-body">
            {loading ? (
              <div className="loading"><div className="spinner" /></div>
            ) : review ? (
              <div className="review-content" dangerouslySetInnerHTML={{ __html: renderReview(review) }} />
            ) : (
              <div className="empty-state">
                <div className="icon">🔍</div>
                <p>粘贴代码后点击「开始审查」</p>
                <p style={{ fontSize: 12, marginTop: 8 }}>支持 TypeScript, JavaScript, Python, Go, Rust 等 16 种语言</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="panel" style={{ marginTop: 24 }}>
        <div className="panel-header">
          <span>审查历史</span>
          <span style={{ color: '#484f58', fontWeight: 400 }}>{history.length} 条记录</span>
        </div>
        <div className="history-list">
          {history.length === 0 ? (
            <div className="empty-state">
              <p>暂无审查记录</p>
            </div>
          ) : (
            history.map(item => (
              <div
                key={item.id}
                className={`history-item ${selectedId === item.id ? 'active' : ''}`}
                onClick={() => handleLoadReview(item.id)}
              >
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>
                    {item.filename || `审查 #${item.id}`}
                    <span style={{ color: '#8b949e', fontWeight: 400, marginLeft: 8 }}>{item.language}</span>
                  </div>
                  <div className="history-preview">{item.preview}</div>
                  <div className="history-date">{new Date(item.created_at).toLocaleString('zh-CN')}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <span className={`score-badge ${scoreClass(item.score)}`} style={{ fontSize: 20 }}>
                    {item.score}/10
                  </span>
                  <button className="btn btn-danger" style={{ padding: '4px 8px', fontSize: 11 }}
                    onClick={e => { e.stopPropagation(); handleDelete(item.id) }}>
                    删除
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="footer">
        Built with MiMo-V2.5-Pro · GitHub Webhook Ready ·{' '}
        <a href="https://github.com" target="_blank" rel="noopener">View on GitHub</a>
      </div>

      {toast && <div className="toast">{toast}</div>}
    </>
  )
}

function escapeHtml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

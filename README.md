# Code Whisper 🤖

AI-powered code review & auto-fix pipeline, built with **MiMo-V2.5-Pro**.

## Features

- **AI Code Review** — Paste code, get structured review with scores, issues, and fix suggestions
- **Multi-language** — Supports 16 languages: TS, JS, Python, Go, Rust, Java, C/C++, and more
- **GitHub Webhook** — Auto-review PRs on push
- **Auto-fix PRs** — Optional one-click fix PR generation
- **Review History** — SQLite-backed review history with search
- **Offline Mode** — Built-in static analyzer fallback when MiMo API key is not configured

## Quick Start

```bash
npm install
npm start          # starts frontend (:5173) + backend (:3001)
```

Open http://localhost:5173

## Configuration

| Variable | Description |
|----------|-------------|
| `MIMO_API_KEY` | MiMo API key (get from [100t.xiaominimo.com](https://100t.xiaominimo.com)) |
| `GITHUB_TOKEN` | GitHub PAT for auto-fix PR creation |
| `GITHUB_WEBHOOK_SECRET` | Webhook secret for GitHub integration |
| `PORT` | Backend port (default: 3001) |

## Tech Stack

- **Frontend**: React 18 + TypeScript + Vite
- **Backend**: Express + TypeScript
- **Database**: SQLite (better-sqlite3)
- **AI**: MiMo-V2.5-Pro (Xiaomi)

## API

```bash
# Submit code for review
curl -X POST http://localhost:3001/api/review \
  -H 'Content-Type: application/json' \
  -d '{"code":"console.log(1+1)", "language":"javascript"}'

# Get review history
curl http://localhost:3001/api/history

# Health check
curl http://localhost:3001/api/health
```

## License

MIT

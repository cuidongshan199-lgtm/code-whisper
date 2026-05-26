import type { Request, Response } from 'express'
import crypto from 'crypto'

const WEBHOOK_SECRET = process.env.GITHUB_WEBHOOK_SECRET || ''

function verifySignature(req: Request): boolean {
  if (!WEBHOOK_SECRET) return true
  const sig = req.headers['x-hub-signature-256'] as string
  if (!sig) return false
  const hmac = crypto.createHmac('sha256', WEBHOOK_SECRET)
  hmac.update(JSON.stringify(req.body))
  const digest = 'sha256=' + hmac.digest('hex')
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(digest))
}

export async function handleWebhook(req: Request, res: Response) {
  if (!verifySignature(req)) {
    res.status(401).json({ error: 'Invalid signature' })
    return
  }

  const event = req.headers['x-github-event'] as string
  res.status(200).json({ received: event })

  if (event === 'pull_request' && req.body.action === 'opened') {
    const pr = req.body.pull_request
    console.log(`New PR: ${pr.title} by ${pr.user.login}`)
    // In a full implementation, we'd fetch the PR diff and run review
  }
}

export const githubClient = {
  async createPR(owner: string, repo: string, branch: string, title: string, files: Array<{ path: string, content: string }>) {
    const token = process.env.GITHUB_TOKEN
    if (!token) throw new Error('GITHUB_TOKEN not set')

    const baseUrl = `https://api.github.com/repos/${owner}/${repo}`

    // Get default branch SHA
    const mainRes = await fetch(`${baseUrl}/git/refs/heads/main`, {
      headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'code-whisper' }
    })
    if (!mainRes.ok) throw new Error(`Failed to get main branch: ${mainRes.status}`)
    const mainData = await mainRes.json() as any
    const baseSha = mainData.object.sha

    // Create blobs
    const treeItems = []
    for (const file of files) {
      const blobRes = await fetch(`${baseUrl}/git/blobs`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'code-whisper' },
        body: JSON.stringify({ content: file.content, encoding: 'utf-8' })
      })
      const blobData = await blobRes.json() as any
      treeItems.push({ path: file.path, mode: '100644', type: 'blob', sha: blobData.sha })
    }

    // Create tree
    const treeRes = await fetch(`${baseUrl}/git/trees`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'code-whisper' },
      body: JSON.stringify({ base_tree: baseSha, tree: treeItems })
    })
    const treeData = await treeRes.json() as any

    // Create commit
    const commitRes = await fetch(`${baseUrl}/git/commits`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'code-whisper' },
      body: JSON.stringify({
        message: title,
        tree: treeData.sha,
        parents: [baseSha]
      })
    })
    const commitData = await commitRes.json() as any

    // Create branch
    await fetch(`${baseUrl}/git/refs`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'code-whisper' },
      body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: commitData.sha })
    })

    // Create PR
    const prRes = await fetch(`${baseUrl}/pulls`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'code-whisper' },
      body: JSON.stringify({
        title,
        head: branch,
        base: 'main',
        body: '🤖 此 PR 由 Code Whisper (MiMo AI) 自动生成'
      })
    })
    const prData = await prRes.json() as any
    return { url: prData.html_url, number: prData.number }
  }
}

const MIMO_API_URL = 'https://api.xiaominimo.com/v1/chat/completions'
const MIMO_API_KEY = process.env.MIMO_API_KEY || ''

const SYSTEM_PROMPT = `你是一位资深代码审查专家。你的任务是审查用户提交的代码，并给出专业、结构化、直接的意见。

请按以下格式输出审查结果：

## 综合评分：X/10
## 问题数量：X

### 严重问题 🔴
- 列出安全问题、逻辑错误、可能导致崩溃的问题

### 中等问题 🟡
- 列出性能问题、代码异味、不良实践

### 轻微问题 🟢
- 列出风格问题、命名建议、文档缺失

### 优化建议 💡
- 具体的改进方案、替代实现方式

### 修复代码
\`\`\`
// 如果有需要修复的地方，提供修复后的代码片段
\`\`\`

规则：
1. 简洁直接，避免冗长
2. 给出具体行号和修复方案
3. 中文回复
4. 如果代码质量很高，如实评价`

export async function reviewCode(code: string, language: string, filename: string): Promise<string> {
  const langHint = language !== 'auto' ? ` (语言: ${language})` : ''
  const fileHint = filename ? `文件名: ${filename}` : ''

  const userPrompt = `请审查以下代码${langHint}${fileHint}：\n\n\`\`\`\n${code.slice(0, 30000)}\n\`\`\``

  try {
    const response = await fetch(MIMO_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${MIMO_API_KEY}`
      },
      body: JSON.stringify({
        model: 'mimo-v2.5-pro',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.3,
        max_tokens: 4096
      })
    })

    if (!response.ok) {
      const err = await response.text()
      throw new Error(`MiMo API error (${response.status}): ${err}`)
    }

    const data = await response.json() as any
    return data.choices?.[0]?.message?.content || 'No review content returned'
  } catch (err: any) {
    if (err.message.includes('MiMo API error')) throw err
    // Fallback: return demo review if API is not available
    return generateDemoReview(code, language)
  }
}

function generateDemoReview(code: string, language: string): string {
  const lines = code.split('\n')
  const totalLines = lines.length
  const longLines = lines.filter(l => l.length > 100).length
  const todoCount = (code.match(/TODO|FIXME|HACK/gi) || []).length
  const consoleCount = (code.match(/console\.(log|warn|error)/gi) || []).length
  const anyCheck = code.includes('try') && code.includes('catch')
  const hasTypes = code.includes(':') && (code.includes('interface') || code.includes('type '))

  let score = 7
  let issues: string[] = []
  let mediumIssues: string[] = []
  let minorIssues: string[] = []
  let suggestions: string[] = []

  if (todoCount > 0) { score -= todoCount; issues.push(`发现 ${todoCount} 个 TODO/FIXME 标记需要处理`) }
  if (consoleCount > 3) { score -= 1; mediumIssues.push(`存在 ${consoleCount} 处 console 日志，生产环境应移除或使用日志框架`) }
  if (longLines > 5) { score -= 1; minorIssues.push(`有 ${longLines} 行超过 100 字符，影响可读性`) }
  if (!anyCheck) { mediumIssues.push('代码缺少异常处理（try-catch），建议添加错误处理逻辑') }
  if (totalLines > 200) { mediumIssues.push(`文件较长 (${totalLines} 行)，建议拆分为多个模块`) }
  if (hasTypes) { score += 1; suggestions.push('类型定义良好，继续保持') }
  suggestions.push('建议添加单元测试覆盖核心逻辑')
  suggestions.push('建议添加 JSDoc 注释说明公共 API')

  score = Math.max(1, Math.min(10, score))

  const parts = [
    `## 综合评分：${score}/10`,
    `## 问题数量：${issues.length + mediumIssues.length + minorIssues.length}`,
    '',
    '### 严重问题 🔴',
    ...(issues.length ? issues : ['未发现严重问题']),
    '',
    '### 中等问题 🟡',
    ...(mediumIssues.length ? mediumIssues : ['未发现中等问题']),
    '',
    '### 轻微问题 🟢',
    ...(minorIssues.length ? minorIssues : ['未发现轻微问题']),
    '',
    '### 优化建议 💡',
    ...suggestions,
    '',
    `> 注：MiMo API 暂未配置，以上为离线静态分析结果。设置环境变量 \`MIMO_API_KEY\` 启用 AI 审查。`
  ]

  return parts.join('\n')
}

// Minimal Pi RPC stub for restart keep-alive E2E: mid-text, mid-tool, and confirm dialog across restart.
const fs = require('node:fs')
const path = require('node:path')
const readline = require('node:readline')

const [logFile, sessionDir, ...args] = process.argv.slice(2)
const append = (e) => fs.appendFileSync(logFile, `${JSON.stringify({ pid: process.pid, ...e })}\n`)
if (args.includes('--version') || args.includes('-v')) {
  process.stdout.write('1.8.0\n')
  process.exit(0)
}
const idx = args.indexOf('--session')
const sessionFile =
  idx !== -1 && args[idx + 1] ? args[idx + 1] : path.join(sessionDir, `pi-e2e-${process.pid}.jsonl`)
fs.mkdirSync(path.dirname(sessionFile), { recursive: true })
if (!fs.existsSync(sessionFile)) {
  const hdr = { type: 'session', version: 3, id: `pi-${process.pid}`, cwd: process.cwd() }
  fs.writeFileSync(sessionFile, `${JSON.stringify(hdr)}\n`)
}
if (!args.includes('--no-session')) {
  append({ event: 'start', args, sessionFile })
}
const write = (frame) => process.stdout.write(`${JSON.stringify(frame)}\n`)
const model = { provider: 'openai', id: 'gpt-6', name: 'GPT-6', reasoning: false }
let isStreaming = false
let msgTs = 0
const reply = (req, data) => {
  const id = req.id ? { id: req.id } : {}
  write({ ...id, type: 'response', command: req.type, success: true, data })
}
const msg = (text) => ({
  role: 'assistant',
  content: text ? [{ type: 'text', text }] : [],
  timestamp: msgTs
})
const upd = (e, text) =>
  write({ type: 'message_update', assistantMessageEvent: e, message: msg(text) })

readline.createInterface({ input: process.stdin, crlfDelay: Infinity }).on('line', (line) => {
  let req
  try {
    req = JSON.parse(line)
  } catch {
    return
  }
  const endTurn = () => {
    isStreaming = false
    write({ type: 'agent_end' })
    write({ type: 'agent_settled' })
  }
  const st = { sessionFile, model, thinkingLevel: 'medium', isStreaming, isCompacting: false }
  const simple = {
    get_state: { ...st, pendingMessageCount: 0 },
    get_available_models: { models: [model, { ...model, id: 'gpt-6-mini', name: 'GPT-6 mini' }] },
    get_commands: { commands: [] },
    get_session_stats: { tokens: { input: 10, output: 20, total: 30 } }
  }
  if (req.type in simple) {
    reply(req, simple[req.type])
  } else if (req.type === 'prompt') {
    append({ event: 'prompt', message: req.message ?? '' })
    if (req.message === 'Leave this unanswered') {
      // Exit after handover, before Pi confirms the prompt or starts a new turn.
      process.exit(0)
    }
    isStreaming = true
    msgTs = Date.now()
    reply(req, {})
    const full = 'Continuei de onde o Claude parou: criei o teste do botão.'
    write({ type: 'agent_start' })
    write({ type: 'message_start', message: msg('') })
    upd({ type: 'text_delta', contentIndex: 0, delta: full }, full)
    upd({ type: 'text_end', contentIndex: 0, content: full }, full)
    write({ type: 'message_end', message: msg(full) })
    endTurn()
  } else if (req.type === 'extension_ui_response') {
    append({ event: 'dialog_response', id: req.id, confirmed: req.confirmed })
    if (isStreaming && req.id === 'dlg-restart-1') {
      const full = 'Before restart text. After restart text.'
      const result = { details: { patch: '@@ -1 +1 @@\n-old\n+new' } }
      const end = { toolCallId: 'tool-keepalive-1', toolName: 'edit', result, isError: false }
      write({ type: 'tool_execution_end', ...end })
      upd({ type: 'text_delta', contentIndex: 0, delta: 'After restart text.' }, full)
      upd({ type: 'text_end', contentIndex: 0, content: full }, full)
      write({ type: 'message_end', message: msg(full) })
      endTurn()
    }
  } else {
    reply(req, {})
    if (req.type === 'abort' && isStreaming) {
      endTurn()
    }
  }
})

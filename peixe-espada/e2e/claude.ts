import { chmodSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'

/** Um "claude" de mentira que usa os ganchos de verdade: lê o arquivo de ajustes e avisa por HTTP. */
export function claudeDeMentira(): Record<string, string> {
  const pasta = mkdtempSync(join(tmpdir(), 'peixe claude-'))
  const roteiro = join(pasta, 'claude.cjs')
  writeFileSync(
    roteiro,
    `const fs = require('node:fs')
const args = process.argv.slice(2)
if (args.includes('stream-json')) return conversar()
const { hooks } = JSON.parse(fs.readFileSync(args[args.indexOf('--settings') + 1], 'utf8'))
const avisar = async (nome, resto = {}) => {
  const { url, headers } = hooks[nome][0].hooks[0]
  const prontos = Object.fromEntries(
    Object.entries(headers).map(([k, v]) => [k, v.replace(/\\$(\\w+)/g, (_, n) => process.env[n] ?? '')])
  )
  await fetch(url, { method: 'POST', headers: prontos,
    body: JSON.stringify({ hook_event_name: nome, session_id: 'sessao-de-teste', ...resto }) })
}
function conversar() {
  // Como o de verdade, grava a conversa para poder ser retomada.
  const path = require('node:path')
  const pasta = path.join(process.env.CLAUDE_CONFIG_DIR, 'projects', process.cwd().replace(/[^a-zA-Z0-9]/g, '-'))
  fs.mkdirSync(pasta, { recursive: true })
  const mandar = (m) => {
    if (m.message) fs.appendFileSync(path.join(pasta, 'sessao-do-chat.jsonl'), JSON.stringify(m) + '\\n')
    console.log(JSON.stringify({ session_id: 'sessao-do-chat', ...m }))
  }
  const dizer = (text, uuid) => mandar({ type: 'assistant', uuid, message: { content: [{ type: 'text', text }] } })
  require('node:readline').createInterface({ input: process.stdin }).on('line', (linha) => {
    const m = JSON.parse(linha)
    if (m.type === 'user') {
      mandar({ type: 'system', subtype: 'init', model: 'claude-haiku-x' })
      mandar({ type: 'rate_limit_event', rate_limit_info: { unifiedWindows: { five_hour: { utilization: 0.56 }, seven_day: { utilization: 0.76 } } } })
      mandar({ type: 'stream_event', event: { delta: { type: 'text_delta', text: 'Vou ' } } })
      dizer('Vou mudar com **negrito**', 'a1')
      mandar({ type: 'assistant', uuid: 'a2', message: { content: [{ type: 'tool_use', id: 'f1', name: 'Edit', input: { file_path: 'src/Botao.tsx', old_string: 'cinza', new_string: 'verde' } }] } })
      mandar({ type: 'control_request', request_id: 'p1', request: { subtype: 'can_use_tool', tool_name: 'Edit', description: 'Botao.tsx',
        input: { file_path: 'src/Botao.tsx', old_string: 'cinza', new_string: 'verde' }, permission_suggestions: [] } })
    }
    if (m.type === 'control_response') {
      const certo = m.response.response.behavior === 'allow' && m.response.response.updatedInput.new_string === 'verde'
      mandar({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'f1', content: 'ok' }] } })
      dizer(certo ? 'PERMITIDO' : 'NEGADO', 'a3')
      mandar({ type: 'result', subtype: 'success', uuid: 'r1' })
    }
  }).on('close', () => process.exit(0))
}
console.log('ARGS ' + JSON.stringify(args.filter((a, i) => a !== '--settings' && args[i - 1] !== '--settings')))
process.stdin.setRawMode(true)
let colado = ''
process.stdout.write('\\x1b[?2004h')
process.stdin.on('data', async (d) => {
  const texto = d.toString()
  if (texto === '\\x03') process.exit(0)
  colado += texto
  if (texto === '\\r') console.log('RECEBI ' + JSON.stringify(colado))
  if (texto === 't') await avisar('PreToolUse', { tool_name: 'Edit', tool_input: { file_path: '/x/Botao.tsx' } })
  if (texto === 'p') await avisar('PermissionRequest')
  if (texto === 'f') await avisar('Stop')
})
avisar('UserPromptSubmit').then(() => console.log('PRONTO'))
`
  )
  if (process.platform === 'win32') {
    writeFileSync(join(pasta, 'claude.cmd'), `@echo off\r\nnode "%~dp0claude.cjs" %*\r\n`)
  } else {
    writeFileSync(join(pasta, 'claude'), `#!/bin/sh\nexec node "${roteiro}" "$@"\n`)
    chmodSync(join(pasta, 'claude'), 0o755)
  }
  return {
    PATH: pasta + delimiter + process.env.PATH,
    // Sem perfil do usuário para mudar o PATH do teste.
    HOME: mkdtempSync(join(tmpdir(), 'peixe-casa-')),
    CLAUDE_CONFIG_DIR: mkdtempSync(join(tmpdir(), 'peixe-claude-'))
  }
}

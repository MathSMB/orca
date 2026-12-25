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
const { hooks } = JSON.parse(fs.readFileSync(args[args.indexOf('--settings') + 1], 'utf8'))
const avisar = async (nome, resto = {}) => {
  const { url, headers } = hooks[nome][0].hooks[0]
  const prontos = Object.fromEntries(
    Object.entries(headers).map(([k, v]) => [k, v.replace(/\\$(\\w+)/g, (_, n) => process.env[n] ?? '')])
  )
  await fetch(url, { method: 'POST', headers: prontos,
    body: JSON.stringify({ hook_event_name: nome, session_id: 'sessao-de-teste', ...resto }) })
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
    HOME: mkdtempSync(join(tmpdir(), 'peixe-casa-'))
  }
}

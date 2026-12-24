import { chmodSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { expect, test } from '@playwright/test'
import { esperarNoTerminal, esperarShell, fotografar, rodar } from './abrir'
import { abrirComProjeto } from './projeto'

/** Um "claude" de mentira que usa os ganchos de verdade: lê o arquivo de ajustes e avisa por HTTP. */
function claudeDeMentira(): string {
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
  return pasta
}

test('V4: pedido chega intacto, o estado acompanha e o terminal continua depois', async () => {
  const { app, tela } = await abrirComProjeto(undefined, {
    PATH: claudeDeMentira() + delimiter + process.env.PATH,
    // Sem perfil do usuário para mudar o PATH do teste.
    HOME: mkdtempSync(join(tmpdir(), 'peixe-casa-'))
  })
  const pedido = 'troque "cinza" por $verde & avise %PATH% `aqui`'
  await tela.keyboard.press('ControlOrMeta+n')
  await tela.getByLabel(/O que o agente deve fazer/).fill(pedido)
  await fotografar(tela, 'v4-nova-tarefa')
  await tela.getByRole('button', { name: 'Criar tarefa' }).click()
  await esperarNoTerminal(tela, 'PRONTO')
  // JSON.stringify dentro do JSON: as aspas do pedido aparecem escapadas.
  await esperarNoTerminal(tela, JSON.stringify(pedido).slice(1, -1))

  const cartao = tela.getByRole('button', { name: /troque/ })
  await expect(cartao).toContainText('Claude trabalhando')
  await tela.keyboard.press('p')
  await expect(cartao).toContainText('Claude precisa de você')
  await fotografar(tela, 'v4-agente')
  await tela.keyboard.press('Escape')
  await expect(cartao).toContainText('Claude aberto')

  // De outra tarefa, o término aparece como não lido.
  await tela.keyboard.press('t')
  await expect(cartao).toContainText('Claude trabalhando')
  await tela.keyboard.press('f')
  await expect(cartao).toContainText('Claude terminou')

  // O agente sai e o terminal vira shell, na pasta da tarefa.
  await tela.keyboard.press('Control+c')
  await esperarShell(tela)
  await rodar(tela, 'echo continuo')
  await esperarNoTerminal(tela, /^continuo$/m)
  await expect(cartao).not.toContainText('Claude')
  await app.close()
})

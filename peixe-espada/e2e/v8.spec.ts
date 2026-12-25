import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { expect, test } from '@playwright/test'
import { esperarNoTerminal, fotografar } from './abrir'
import { claudeDeMentira } from './claude'
import { abrirComProjeto, criarRepo, criarTarefa } from './projeto'

/** Um `gh` de mentira que guarda o que recebeu e responde como a API do GitHub. */
function ghDeMentira() {
  const pasta = mkdtempSync(join(tmpdir(), 'peixe gh-'))
  const diario = join(pasta, 'diario.txt')
  const roteiro = join(pasta, 'gh.cjs')
  writeFileSync(
    roteiro,
    `const fs = require('node:fs')
const [, caminho, , metodo] = process.argv.slice(2)
const corpo = process.argv.includes('--input') ? fs.readFileSync(0, 'utf8') : ''
fs.appendFileSync(${JSON.stringify(diario)}, (metodo ?? 'GET') + ' ' + caminho + ' ' + corpo + '\\n')
const criado = fs.readFileSync(${JSON.stringify(diario)}, 'utf8').includes('POST ')
const pr = { number: 7, title: 'Botão verde', html_url: 'https://github.com/eu/loja/pull/7', state: 'open',
  draft: false, merged_at: null, mergeable: true, head: { sha: 'abc', ref: 'x' }, base: { ref: 'main', repo: {} } }
const responder = (r) => console.log(typeof r === 'string' ? r : JSON.stringify(r))
if (metodo === 'POST' || metodo === 'PUT') responder(pr)
else if (/\\/logs$/.test(caminho)) responder('2026-01-01T00:00:00.0Z antes\\n2026-01-01T00:00:01.0Z \\x1b[31mquebrou aqui\\x1b[0m\\n2026-01-01T00:00:02.0Z ##[error]saiu com 1\\n2026-01-01T00:00:03.0Z limpeza')
else if (/pulls\\?/.test(caminho)) responder(criado ? [pr] : [])
else if (/check-runs/.test(caminho)) responder({ check_runs: [
  { id: 1, name: 'testes', status: 'completed', conclusion: 'failure', details_url: 'https://github.com/eu/loja/actions/runs/1/job/99' },
  { id: 2, name: 'estilo', status: 'completed', conclusion: 'success', details_url: null }] })
else if (/\\/status$/.test(caminho)) responder({ statuses: [] })
else if (/\\/comments/.test(caminho)) responder(/pulls/.test(caminho) ? [{ id: 5, body: 'Falta um teste', user: { login: 'ana' }, path: 'src/Botao.tsx', line: 3 }] : [])
else if (/issues\\?/.test(caminho)) responder([{ number: 12, title: 'Frete errado', body: 'Cobra duas vezes', html_url: 'https://github.com/eu/loja/issues/12' }])
else responder(pr)
`
  )
  if (process.platform === 'win32') {
    writeFileSync(join(pasta, 'gh.cmd'), `@echo off\r\nnode "%~dp0gh.cjs" %*\r\n`)
  } else {
    writeFileSync(join(pasta, 'gh'), `#!/bin/sh\nexec node "${roteiro}" "$@"\n`)
    chmodSync(join(pasta, 'gh'), 0o755)
  }
  return { pasta, diario: () => readFileSync(diario, 'utf8') }
}

test('V8: da issue ao merge sem sair do app', async () => {
  test.skip(process.platform === 'win32', 'O gh de mentira seria um .cmd; o de verdade é um .exe.')
  const gh = ghDeMentira()
  const env = claudeDeMentira()
  const repo = criarRepo()
  const servidor = mkdtempSync(join(tmpdir(), 'peixe-servidor-'))
  repo.git('init', '-q', '--bare', servidor)
  // Para o Git, "github.com/eu/loja" é a pasta ao lado; para o app, é o GitHub.
  repo.git(
    'config',
    `url.${servidor.replaceAll('\\', '/')}.pushInsteadOf`,
    'https://github.com/eu/loja.git'
  )
  repo.git('remote', 'add', 'origin', 'https://github.com/eu/loja.git')
  const { app, tela } = await abrirComProjeto(repo, {
    ...env,
    PATH: gh.pasta + delimiter + env.PATH
  })
  const direita = tela.getByRole('complementary', { name: 'Barra de arquivos e Git' })

  await tela.keyboard.press('ControlOrMeta+Shift+h')
  await direita.getByRole('tab', { name: 'Issues', exact: true }).click()
  await direita.getByText('Frete errado').hover()
  await direita.getByRole('button', { name: 'Começar' }).click()
  await expect(tela.getByLabel(/O que o agente deve fazer/)).toHaveValue(
    /#12.*Frete errado[\s\S]*Cobra duas vezes/
  )
  await tela.keyboard.press('Escape')

  await criarTarefa(tela, 'Botão verde')
  await direita.getByLabel('Descrição').fill('Deixa verde')
  await direita.getByRole('button', { name: 'Enviar e abrir' }).click()
  await expect(direita.getByText('#7')).toBeVisible()
  const criacao = gh
    .diario()
    .split('\n')
    .find((l) => l.startsWith('POST'))!
  expect(JSON.parse(criacao.slice(criacao.indexOf('{')))).toEqual({
    title: 'Botão verde',
    body: 'Deixa verde',
    head: 'botao-verde',
    base: 'main',
    draft: false
  })
  expect(repo.git('--git-dir', servidor, 'branch', '--list').trim()).toBe('botao-verde')
  await expect(direita.getByText('Falta um teste')).toBeVisible()
  await fotografar(tela, 'v8-pr')

  // A falha vai para o agente já sem datas, cores nem o que veio depois do erro.
  await direita.getByRole('button', { name: 'Corrigir' }).click()
  await esperarNoTerminal(tela, 'quebrou aqui')
  await direita.getByRole('button', { name: 'Fazer o merge' }).click()
  await direita.getByRole('button', { name: /Clique de novo/ }).click()
  await expect
    .poll(gh.diario)
    .toContain('PUT repos/eu/loja/pulls/7/merge {"merge_method":"squash"}')
  await app.close()
})

import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { abrir, esperarNoTerminal, esperarShell, fotografar, lerTerminal, rodar } from './abrir'
import { claudeDeMentira } from './claude'
import { abrirComProjeto } from './projeto'

const windows = process.platform === 'win32'
/** Pelo número: no Windows, o Playwright abre o app por um intermediário, e matá-lo não basta. */
const matar = (pid: number) =>
  windows ? execFileSync('taskkill', ['/F', '/PID', `${pid}`]) : process.kill(pid, 'SIGKILL')

test('V7: o agente sobrevive a fechar e até a matar o app', async () => {
  const env = claudeDeMentira()
  const { app, tela, dados } = await abrirComProjeto(undefined, env)
  await tela.getByRole('button', { name: 'Nova aba' }).click()
  await tela.getByRole('menuitem', { name: 'Claude', exact: true }).click()
  await esperarNoTerminal(tela, 'PRONTO')
  await expect(tela.locator('[aria-current=true]')).toContainText('Claude trabalhando')
  const { pid } = JSON.parse(readFileSync(join(dados, 'hospedeiro.json'), 'utf8')) as {
    pid: number
  }
  // Fechar: a resposta padrão dos testes é "Deixar rodando".
  await app.close()

  const segunda = await abrir(dados, env)
  await esperarNoTerminal(segunda.tela, 'PRONTO')
  await expect(segunda.tela.locator('[aria-current=true]')).toContainText('Claude trabalhando')
  await segunda.tela.locator('[data-foco=true]').click()
  await segunda.tela.keyboard.press('f')
  await expect(segunda.tela.locator('[aria-current=true]')).toContainText('Claude terminou')
  // Queda do app, sem despedida.
  matar(await segunda.app.evaluate(() => process.pid))
  await new Promise((pronto) => setTimeout(pronto, 1500))

  const terceira = await abrir(dados, env)
  await esperarNoTerminal(terceira.tela, 'PRONTO')
  await expect(terceira.tela.locator('[aria-current=true]')).toContainText('Claude terminou')
  const agora = JSON.parse(readFileSync(join(dados, 'hospedeiro.json'), 'utf8')) as { pid: number }
  expect(agora.pid).toBe(pid)

  await terceira.tela.getByRole('button', { name: '1 agente' }).click()
  await expect(terceira.tela.getByText(/\d processos?$/)).toBeVisible({ timeout: 20_000 })
  await fotografar(terceira.tela, 'v7-recursos')
  await terceira.tela.keyboard.press('Escape')

  // Se o processo dos terminais cair, a tela diz, e Enter recomeça.
  matar(pid)
  await esperarNoTerminal(terceira.tela, 'Aperte Enter')
  await terceira.tela.locator('[data-foco=true]').click()
  await terceira.tela.keyboard.press('Enter')
  await expect.poll(async () => (await lerTerminal(terceira.tela)).includes('PRONTO')).toBe(true)
  await terceira.app.evaluate(({ dialog }) => {
    dialog.showMessageBox = (() => Promise.resolve({ response: 1 })) as never
  })
  await terceira.app.close()
})

test('V7: terminal parado volta com o que estava escrito, e tarefa dorme e acorda', async () => {
  const { app, tela, dados } = await abrirComProjeto()
  await rodar(tela, 'echo lembre-disto')
  await esperarNoTerminal(tela, /^lembre-disto$/m)
  await app.close()
  const outra = await abrir(dados)
  await esperarNoTerminal(outra.tela, 'sessão anterior')
  expect(await lerTerminal(outra.tela)).toMatch(/^lembre-disto$/m)

  await outra.tela.locator('[aria-current=true]').click({ button: 'right' })
  await outra.tela.getByRole('menuitem', { name: 'Pôr para dormir' }).click()
  await expect(outra.tela.getByText('Esta tarefa está dormindo')).toBeVisible()
  await outra.tela.getByRole('button', { name: 'Acordar' }).click()
  await esperarShell(outra.tela)
  await rodar(outra.tela, 'echo acordei')
  await esperarNoTerminal(outra.tela, /^acordei$/m)
  await outra.app.close()
})

test('V7: depois de atualizar o app, o processo antigo e parado não fica órfão', async () => {
  const { app, tela, dados } = await abrirComProjeto()
  await rodar(tela, 'echo antigo')
  await esperarNoTerminal(tela, /^antigo$/m)
  const arquivo = join(dados, 'hospedeiro.json')
  const antigo = JSON.parse(readFileSync(arquivo, 'utf8')) as { pid: number; protocolo: number }
  // O app cai, e a versão nova fala outro protocolo.
  matar(await app.evaluate(() => process.pid))
  await new Promise((pronto) => setTimeout(pronto, 1500))
  writeFileSync(arquivo, JSON.stringify({ ...antigo, protocolo: antigo.protocolo - 1 }))
  const nova = await abrir(dados)
  await esperarShell(nova.tela)
  const novo = JSON.parse(readFileSync(arquivo, 'utf8')) as { pid: number }
  expect(novo.pid).not.toBe(antigo.pid)
  const vivo = () => {
    try {
      return process.kill(antigo.pid, 0)
    } catch {
      return false
    }
  }
  // Sem terminais e sem app, ele se encerra em até 15 segundos.
  await expect.poll(vivo, { timeout: 22_000 }).toBe(false)
  await nova.app.close()
})

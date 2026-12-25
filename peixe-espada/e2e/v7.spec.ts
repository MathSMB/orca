import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { abrir, esperarNoTerminal, esperarShell, fotografar, lerTerminal, rodar } from './abrir'
import { claudeDeMentira } from './claude'
import { abrirComProjeto } from './projeto'

const windows = process.platform === 'win32'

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
  segunda.app.process().kill('SIGKILL')
  await new Promise((pronto) => setTimeout(pronto, windows ? 5000 : 1500))

  if (windows) {
    console.log(
      execFileSync('powershell', [
        '-NoProfile',
        '-Command',
        'Get-CimInstance Win32_Process | Where-Object Name -match "electron" | ForEach-Object { "$($_.ProcessId) pai $($_.ParentProcessId): $($_.CommandLine)" }'
      ])
        .toString()
        .slice(0, 4000)
    )
  }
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
  execFileSync(windows ? 'taskkill' : 'kill', windows ? ['/F', '/PID', `${pid}`] : ['-9', `${pid}`])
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

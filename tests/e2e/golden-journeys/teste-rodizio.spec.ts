import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { expect, test } from '@stablyai/playwright-test'
import {
  attachRepoAndOpenTerminal,
  createRestartSession
} from '../desktop/electron-fixtures/orca-restart'
import {
  ensureTerminalVisible,
  waitForActiveWorktree,
  waitForSessionReady
} from '../desktop/renderer-probes/store'
import { createSeededTestRepo } from '../workspaces/repository-fixtures/seeded-test-repo'
import { cleanupTestRepository } from '../global-teardown'
// Prova manual da entrega 6: PROVA_ORDEM=claude,pi (com rodízio) ou vazio (sem).
const S = `${process.cwd()}/tests/e2e/fixtures/`
// oxlint-disable-next-line no-empty-pattern -- A prova abre o próprio app.
test('rodizio', async ({}, testInfo) => {
  test.setTimeout(200_000)
  const repo = createSeededTestRepo({ publishPath: false })
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rodizio-'))
  const claudeLog = path.join(dir, 'claude.jsonl'),
    piLog = path.join(dir, 'pi.jsonl')
  const win = process.platform === 'win32'
  const nome = (n: string) => path.join(dir, win ? `${n}.cmd` : n)
  const faz = (n: string, stub: string, args: string) => {
    const node = `"${process.execPath}" "${path.join(S, stub)}" ${args}`
    fs.writeFileSync(
      nome(n),
      win ? `@echo off\r\n${node} %*\r\n` : `#!/bin/sh\nexec ${node} "$@"\n`
    )
    fs.chmodSync(nome(n), 0o755)
  }
  faz('claude', 'teste-claude.cjs', `"${claudeLog}"`)
  faz('pi', 'teste-pi.cjs', `"${piLog}" "${path.join(dir, 's')}"`)
  const session = createRestartSession(testInfo, {
    PATH: `${dir}${path.delimiter}${process.env.PATH}`
  })
  let app
  try {
    const a = await session.launch()
    app = a.app
    const p = a.page
    app
      .process()
      .stdout?.on(
        'data',
        (d) => /rodizio/.test(String(d)) && console.log('LOG', String(d).slice(0, 600))
      )
    app
      .process()
      .stderr?.on(
        'data',
        (d) => /rodizio|usage-limit/.test(String(d)) && console.log('LOG', String(d).slice(0, 600))
      )
    await waitForSessionReady(p)
    await attachRepoAndOpenTerminal(p, repo)
    await waitForActiveWorktree(p)
    await ensureTerminalVisible(p)
    await p.setViewportSize({ width: 1280, height: 820 })
    await p.evaluate(
      async (d) => {
        await window.__store?.getState().updateSettings({
          nativeChatProviders: { claude: true, codex: true, pi: true },
          defaultTuiAgent: 'claude',
          nativeChatUsageLimitFallbackAgents: ['pi'],
          agentCmdOverrides: d,
          uiLanguage: 'pt',
          theme: 'dark'
        })
      },
      { pi: `"${nome('pi')}"`, claude: `"${nome('claude')}"` }
    )
    const F = { force: true },
      T = { timeout: 40_000 }
    await p.waitForTimeout(1500)
    await p.locator('button[aria-label="Nova aba"], button[aria-label="New tab"]').last().click(F)
    await p
      .getByRole('menuitem', { name: /^Claude/i })
      .first()
      .click(F)
    const chat = p.locator('[data-native-chat-root="true"]').last()
    await expect(chat).toBeVisible(T)
    await chat.getByRole('textbox').click(F)
    await p.keyboard.type('Deixe o botão Comprar verde e crie um teste.')
    await p.keyboard.press('Enter')
    const foto = async (n: string) => {
      await p.screenshot({ path: testInfo.outputPath(`${n}.png`) })
    }
    const avisos = async () =>
      (await p.locator('[data-sonner-toast]').allInnerTexts()).join(' ## ').replaceAll('\n', ' / ')
    await expect(p.locator('[data-sonner-toast]', { hasText: 'assumiu' })).toBeVisible({
      timeout: 40_000
    })
    console.log('AVISO 1:', await avisos())
    await expect(chat).toContainText('Continuei de onde o Claude parou', { timeout: 20_000 })
    await p.waitForTimeout(1200)
    await foto('1-assumiu')
    await expect(p.locator('[data-sonner-toast]', { hasText: 'voltou' })).toBeVisible({
      timeout: 75_000
    })
    console.log('AVISO 2:', await avisos())
    await p.waitForTimeout(1000)
    await foto('2-voltou')
    const antes = fs
      .readFileSync(claudeLog.replace('.jsonl', '-inputs.jsonl'), 'utf8')
      .trim()
      .split('\n').length
    await chat.getByRole('textbox').click(F)
    await p.keyboard.type('Obrigado, agora revise.')
    await p.keyboard.press('Enter')
    await expect(chat).toContainText('Stub reply', { timeout: 30_000 })
    await p.waitForTimeout(800)
    await foto('3-de-volta')
    const linhas = fs
      .readFileSync(claudeLog.replace('.jsonl', '-inputs.jsonl'), 'utf8')
      .trim()
      .split('\n')
    const pi = fs
      .readFileSync(piLog, 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
      .filter((e) => e.event === 'prompt')
    console.log(
      'CLAUDE antes da minha mensagem:',
      antes,
      '| depois:',
      linhas.length,
      '| PI:',
      pi.length
    )
    console.log('PI recebeu:', pi[0].message.slice(-260))
    console.log('CLAUDE recebeu na volta:', linhas.at(-1).slice(0, 900))
  } finally {
    await session.dispose(app)
    cleanupTestRepository(repo)
  }
})

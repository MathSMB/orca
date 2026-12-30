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
  const faz = (n: string, stub: string, args: string) => {
    fs.writeFileSync(
      path.join(dir, n),
      `#!/bin/sh\nexec "${process.execPath}" "${S}${stub}" ${args} "$@"\n`
    )
    fs.chmodSync(path.join(dir, n), 0o755)
  }
  faz('claude', 'prova-claude-no-limite.cjs', `"${claudeLog}"`)
  faz('pi', 'prova-pi-continua.cjs', `"${piLog}" "${path.join(dir, 's')}"`)
  const ordem = process.env.PROVA_ORDEM ?? ''
  const session = createRestartSession(testInfo, {
    PATH: `${dir}:${process.env.PATH}`,
    PEIXE_ORDEM_DAS_IAS: ordem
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
    await p.evaluate(async (d) => {
      await window.__store?.getState().updateSettings({
        nativeChatProviders: { claude: true, codex: true, pi: true },
        defaultTuiAgent: 'claude',
        agentCmdOverrides: { pi: `"${d}/pi"`, claude: `"${d}/claude"` },
        uiLanguage: 'pt',
        theme: 'dark'
      })
    }, dir)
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
    await expect(chat).toContainText(/atingiu|parou|limit hit/, T)
    const t0 = Date.now()
    if (ordem) {
      await expect(chat).toContainText('Continuei de onde o Claude parou', { timeout: 60_000 })
    }
    console.log('TROCOU EM', ((Date.now() - t0) / 1000).toFixed(1), 's')
    await p.waitForTimeout(1500)
    await p.screenshot({ path: testInfo.outputPath('depois-do-limite.png') })
    await p.waitForTimeout(Math.max(0, 75_000 - (Date.now() - t0)))
    const pedidos = fs
      .readFileSync(claudeLog.replace('.jsonl', '-inputs.jsonl'), 'utf8')
      .trim()
      .split('\n').length
    const pi = fs.existsSync(piLog)
      ? fs
          .readFileSync(piLog, 'utf8')
          .trim()
          .split('\n')
          .map((l) => JSON.parse(l))
          .filter((e) => e.event === 'prompt')
      : []
    console.log(
      'PEDIDOS AO CLAUDE depois da volta do limite:',
      pedidos,
      '| PEDIDOS À OUTRA IA:',
      pi.length
    )
    if (pi[0]) {
      console.log(`O QUE A OUTRA IA RECEBEU:\n${pi[0].message.slice(0, 2200)}`)
    }
  } finally {
    await session.dispose(app)
    cleanupTestRepository(repo)
  }
})

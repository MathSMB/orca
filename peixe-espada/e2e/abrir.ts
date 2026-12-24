import { _electron, expect, type ElectronApplication, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'

/** Abre o app compilado, como o usuário abriria. */
export async function abrir(): Promise<{ app: ElectronApplication; tela: Page }> {
  // O isolamento de processos do Chromium não funciona nas máquinas Linux da CI.
  const args = process.platform === 'linux' ? ['--no-sandbox', '.'] : ['.']
  const app = await _electron.launch({ args })
  const tela = await app.firstWindow()
  await tela.waitForLoadState('domcontentloaded')
  // A janela só aparece depois do primeiro desenho; antes disso não há o que fotografar.
  const janela = await app.browserWindow(tela)
  await expect.poll(() => janela.evaluate((j) => j.isVisible())).toBe(true)
  return { app, tela }
}

export async function fotografar(tela: Page, nome: string): Promise<void> {
  mkdirSync('fotos', { recursive: true })
  await tela.screenshot({ path: `fotos/${process.platform}-${nome}.png` })
}

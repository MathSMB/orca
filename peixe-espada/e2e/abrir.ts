import { _electron, expect, type ElectronApplication, type Page } from '@playwright/test'
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export interface Aberto {
  app: ElectronApplication
  tela: Page
  dados: string
}

/** Abre o app compilado, como o usuário abriria, com dados só do teste. */
export async function abrir(
  dados = mkdtempSync(join(tmpdir(), 'peixe-')),
  env: Record<string, string> = {}
): Promise<Aberto> {
  // O isolamento de processos do Chromium não funciona nas máquinas Linux da CI.
  const empacotado = process.env.PEIXE_EMPACOTADO
  const args = [
    ...(process.platform === 'linux' ? ['--no-sandbox'] : []),
    ...(empacotado ? [] : ['.'])
  ]
  const app = await _electron.launch({
    ...(empacotado ? { executablePath: empacotado } : {}),
    // Sem isto, o Playwright força o tema claro e esconde o que o app faz.
    colorScheme: null,
    args: [...args, '--lang=pt-BR'],
    env: {
      ...(process.env as Record<string, string>),
      PEIXE_DADOS: dados,
      PEIXE_SEM_FOCO: '1',
      ...env
    }
  })
  const tela = await app.firstWindow()
  tela.setDefaultTimeout(10_000)
  const erros: string[] = []
  tela.on('pageerror', (erro) => {
    console.log('erro na tela:', erro.message)
    erros.push(erro.message)
  })
  await tela.waitForLoadState('domcontentloaded')
  // A janela só aparece depois do primeiro desenho; antes disso não há o que fotografar.
  const janela = await app.browserWindow(tela)
  await expect.poll(() => janela.evaluate((j) => j.isVisible()), { timeout: 20_000 }).toBe(true)
  // Fechar com um agente aberto pergunta; nos testes, a resposta é sim.
  await app.evaluate(({ dialog }) => {
    dialog.showMessageBox = (() =>
      Promise.resolve({ response: 0, checkboxChecked: false })) as never
  })
  app.on('close', () => {
    if (erros.length > 0) {
      console.log(readFileSync(join(dados, 'registro.log'), 'utf8').slice(-1500))
    }
    expect(erros).toEqual([])
  })
  return { app, tela, dados }
}

export async function fotografar(tela: Page, nome: string): Promise<void> {
  mkdirSync('fotos', { recursive: true })
  await tela.screenshot({ path: `fotos/${process.platform}-${nome}.png` })
}

/** O texto do terminal visível, com as linhas quebradas pela largura já reunidas. */
export const lerTerminal = (tela: Page, qual = '[data-foco=true]'): Promise<string> =>
  tela.evaluate((seletor) => {
    const dono = (document.querySelector(`${seletor} > div`) ??
      document.querySelector('[data-terminal] > div')) as unknown as {
      lerTexto?: () => string
    } | null
    return dono?.lerTexto?.() ?? ''
  }, qual)

export async function rodar(tela: Page, comando: string): Promise<void> {
  await tela.keyboard.type(comando)
  await tela.keyboard.press('Enter')
}

export async function esperarNoTerminal(tela: Page, texto: string | RegExp): Promise<void> {
  const conferir = expect.poll(() => lerTerminal(tela), { timeout: 20_000 })
  await (typeof texto === 'string' ? conferir.toContain(texto) : conferir.toMatch(texto))
}

/** Espera o shell mostrar que está pronto. */
export const esperarShell = (tela: Page) => esperarNoTerminal(tela, /[>$#%] ?$/)

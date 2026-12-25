import { app, session, webContents, type WebContents } from 'electron'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ErroDoApp, type Apontado } from '../comum/contrato'
import type { Avisar } from './ponte'
import { APONTAR, PARAR_DE_APONTAR } from './apontar'

export const PARTICAO = 'persist:navegador'
const ehPagina = (endereco: string) => /^(https?:|about:blank$)/i.test(endereco)

/** As páginas abertas dentro do app são de fora: não ganham nada do sistema nem do app. */
export function protegerNavegador(janela: WebContents, avisar: Avisar): void {
  const sessao = session.fromPartition(PARTICAO)
  sessao.setSpellCheckerLanguages([])
  sessao.setSpellCheckerEnabled(false)
  sessao.setPermissionRequestHandler((_pagina, tipo, responder) =>
    responder(tipo === 'fullscreen' || tipo === 'clipboard-sanitized-write')
  )
  janela.on('will-attach-webview', (evento, preferencias, atributos) => {
    delete preferencias.preload
    preferencias.nodeIntegration = false
    preferencias.nodeIntegrationInSubFrames = false
    preferencias.contextIsolation = true
    preferencias.sandbox = true
    preferencias.webSecurity = true
    if (atributos.partition !== PARTICAO || !ehPagina(atributos.src ?? '')) {
      evento.preventDefault()
    }
  })
  janela.on('did-attach-webview', (_evento, pagina) => {
    pagina.setWindowOpenHandler(({ url }) => {
      if (ehPagina(url)) {
        avisar('navegador:abrir', { endereco: url })
      }
      return { action: 'deny' }
    })
    pagina.on('will-navigate', (evento, url) => {
      if (!ehPagina(url)) {
        evento.preventDefault()
      }
    })
    // Com o foco na página, os atalhos do app não chegariam à janela.
    pagina.on('before-input-event', (_tecla, tecla) => {
      if (tecla.type === 'keyDown' && (tecla.control || tecla.meta)) {
        const { key, code, control, meta, shift, alt } = tecla
        avisar('navegador:tecla', { key, code, control, meta, shift, alt })
      }
    })
  })
}

/** Só páginas embutidas na nossa janela; um número qualquer não alcança a própria tela do app. */
function pegarPagina(id: number, janela: WebContents | undefined): WebContents {
  const pagina = webContents.fromId(id)
  if (!pagina || pagina.getType() !== 'webview' || pagina.hostWebContents !== janela) {
    throw new ErroDoApp('pagina-ausente')
  }
  return pagina
}

export function abrirFerramentas(id: number, janela: WebContents | undefined): void {
  pegarPagina(id, janela).openDevTools({ mode: 'detach' })
}

/** Espera o usuário clicar em um elemento da página e conta qual foi, com uma foto dele. */
export async function apontar(
  id: number,
  janela: WebContents | undefined
): Promise<Apontado | null> {
  const pagina = pegarPagina(id, janela)
  const achado = (await pagina.executeJavaScript(APONTAR, true)) as
    | (Omit<Apontado, 'imagem' | 'endereco'> & {
        caixa: { x: number; y: number; width: number; height: number }
      })
    | null
  if (!achado) {
    return null
  }
  const { caixa, ...elemento } = achado
  // Uma margem em volta mostra o elemento no contexto dele.
  const foto = await pagina
    .capturePage({
      x: Math.max(0, Math.floor(caixa.x - 24)),
      y: Math.max(0, Math.floor(caixa.y - 24)),
      width: Math.ceil(Math.min(caixa.width + 48, 1600)),
      height: Math.ceil(Math.min(caixa.height + 48, 1200))
    })
    .catch(() => null)
  let imagem: string | null = null
  if (foto && !foto.isEmpty()) {
    const pasta = join(app.getPath('temp'), 'peixe-espada')
    await mkdir(pasta, { recursive: true, mode: 0o700 })
    imagem = join(pasta, `apontado-${Date.now()}.png`)
    await writeFile(imagem, foto.toPNG(), { mode: 0o600 })
  }
  // A página é de fora: o que ela conta é cortado e tratado como dado.
  const cortar = (texto: unknown, limite: number) => String(texto ?? '').slice(0, limite)
  return {
    seletor: cortar(elemento.seletor, 400),
    html: cortar(elemento.html, 1500),
    texto: cortar(elemento.texto, 200),
    componentes: cortar(elemento.componentes, 200),
    endereco: pagina.getURL().slice(0, 1000),
    imagem
  }
}

export async function pararDeApontar(id: number, janela: WebContents | undefined): Promise<void> {
  await pegarPagina(id, janela).executeJavaScript(PARAR_DE_APONTAR)
}

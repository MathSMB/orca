import { BrowserWindow, nativeTheme, screen, type Rectangle } from 'electron'
import { join } from 'node:path'
import { ENDERECO_DO_APP } from './protocolo'
import type { Dados } from './dados'

const ALTURA_DO_TOPO = 36

const coresDoTopo = () =>
  nativeTheme.shouldUseDarkColors
    ? { color: '#171717', symbolColor: '#acacac', height: ALTURA_DO_TOPO }
    : { color: '#f5f5f5', symbolColor: '#696969', height: ALTURA_DO_TOPO }

/** Um monitor desligado não pode deixar a janela fora da tela. */
function posicaoGuardada(dados: Dados): Partial<Rectangle> {
  const r = dados.ler('janela') as Rectangle | undefined
  if (!r || ![r.x, r.y, r.width, r.height].every(Number.isFinite)) {
    return { width: 1280, height: 800 }
  }
  const area = screen.getDisplayMatching(r).workArea
  const visivel =
    r.x < area.x + area.width - 80 &&
    r.x + r.width > area.x + 80 &&
    r.y >= area.y - 10 &&
    r.y < area.y + area.height - 40
  return visivel ? r : { width: r.width, height: r.height }
}

export function criarJanela(dados: Dados): BrowserWindow {
  const mac = process.platform === 'darwin'
  const janela = new BrowserWindow({
    ...posicaoGuardada(dados),
    minWidth: 480,
    minHeight: 320,
    show: false,
    title: 'Peixe-espada',
    autoHideMenuBar: true,
    titleBarStyle: mac ? 'hiddenInset' : 'hidden',
    titleBarOverlay: mac ? false : coresDoTopo(),
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#171717' : '#f5f5f5',
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      // A tela não alcança Node nem arquivos: tudo passa pela ponte.
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      // Para o navegador embutido; cada página é conferida antes de abrir (navegador.ts).
      webviewTag: true
    }
  })
  if (dados.ler('maximizada')) {
    janela.maximize()
  }

  // Mostrar só depois do primeiro desenho evita um clarão ao abrir. Nos testes, sem roubar o foco.
  janela.once('ready-to-show', () =>
    process.env.PEIXE_SEM_FOCO ? janela.showInactive() : janela.show()
  )

  const aoMudarTema = () => {
    if (!mac) {
      janela.setTitleBarOverlay(coresDoTopo())
    }
  }
  nativeTheme.on('updated', aoMudarTema)
  janela.on('closed', () => nativeTheme.off('updated', aoMudarTema))
  janela.on('close', () => {
    dados.gravar('janela', janela.getNormalBounds())
    dados.gravar('maximizada', janela.isMaximized())
  })

  // Uma IDE de uma janela só: ela não abre outras nem vai para outro endereço.
  janela.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  janela.webContents.on('will-navigate', (evento) => evento.preventDefault())
  janela.webContents.session.setPermissionRequestHandler((_tela, _tipo, responder) =>
    responder(false)
  )

  const enderecoDeDesenvolvimento = process.env.ELECTRON_RENDERER_URL
  if (enderecoDeDesenvolvimento) {
    void janela.loadURL(enderecoDeDesenvolvimento)
  } else {
    void janela.loadURL(ENDERECO_DO_APP)
  }
  return janela
}

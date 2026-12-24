import { BrowserWindow } from 'electron'
import { join } from 'node:path'

export function criarJanela(): BrowserWindow {
  const janela = new BrowserWindow({
    width: 1100,
    height: 720,
    minWidth: 480,
    minHeight: 320,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#0a0a0a',
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      // A tela não alcança Node nem arquivos: tudo passa pela ponte.
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      // O corretor ortográfico baixa dicionários de um servidor do Google.
      spellcheck: false
    }
  })

  // Mostrar só depois do primeiro desenho evita um clarão branco ao abrir.
  janela.once('ready-to-show', () => janela.show())

  // Uma IDE de uma janela só: ela não abre outras nem vai para outro endereço.
  janela.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  janela.webContents.on('will-navigate', (evento) => evento.preventDefault())

  const enderecoDeDesenvolvimento = process.env.ELECTRON_RENDERER_URL
  if (enderecoDeDesenvolvimento) janela.loadURL(enderecoDeDesenvolvimento)
  else janela.loadFile(join(import.meta.dirname, '../renderer/index.html'))

  return janela
}

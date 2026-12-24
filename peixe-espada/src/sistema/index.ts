import { app, BrowserWindow, clipboard, dialog, Menu, nativeTheme, session, shell } from 'electron'
import { release } from 'node:os'
import { join } from 'node:path'
import { ErroDoApp, esquemaConfig, type Config } from '../comum/contrato'
import { criarTextos, escolherIdioma } from '../comum/textos'
import { Terminais } from '../hospedeiro/terminais'
import { lerArea } from './area'
import { Dados } from './dados'
import { criarJanela } from './janela'
import { enderecoPermitido } from './links'
import { criarAvisar, ligarPonte } from './ponte'
import { abrirRegistro, registrar } from './registro'

if (process.env.PEIXE_DADOS) {
  app.setPath('userData', process.env.PEIXE_DADOS)
}

let janela: BrowserWindow | null = null
const tela = () => janela?.webContents
const avisar = criarAvisar(tela)

const temas = { sistema: 'system', claro: 'light', escuro: 'dark' } as const

function iniciar(): void {
  // O corretor ortográfico pede dicionários ao Google assim que a sessão nasce.
  session.defaultSession.setSpellCheckerLanguages([])
  session.defaultSession.setSpellCheckerEnabled(false)
  const pasta = app.getPath('userData')
  abrirRegistro(pasta)
  registrar('info', 'inicio', `${app.getVersion()} ${process.platform}`)
  const dados = new Dados(join(pasta, 'peixe-espada.db'))
  const terminais = new Terminais(
    (id, texto) => avisar('terminal:dados', { id, texto }),
    (id, codigo) => avisar('terminal:fim', { id, codigo })
  )
  const idiomaAtual = () => escolherIdioma(dados.config().idioma, app.getLocale())
  const textos = criarTextos(idiomaAtual())
  nativeTheme.themeSource = temas[dados.config().tema]

  ligarPonte(tela, {
    'app:inicio': () => ({
      config: dados.config(),
      idioma: idiomaAtual(),
      plataforma: process.platform,
      windows: process.platform === 'win32' ? Number(release().split('.')[2]) || 0 : 0,
      versao: app.getVersion()
    }),
    'config:gravar': (mudanca) => {
      const config: Config = esquemaConfig.parse({ ...dados.config(), ...mudanca })
      dados.gravar('config', config)
      nativeTheme.themeSource = temas[config.tema]
      void textos.changeLanguage(idiomaAtual())
      return { config, idioma: idiomaAtual() }
    },
    'terminal:abrir': (pedido) => terminais.abrir(pedido),
    'terminal:escrever': ({ id, texto }) => terminais.escrever(id, texto),
    'terminal:tamanho': ({ id, colunas, linhas }) => terminais.tamanho(id, colunas, linhas),
    'terminal:recebi': ({ id, quantos }) => terminais.recebi(id, quantos),
    'terminal:encerrar': ({ id }) => terminais.encerrar(id),
    'link:abrir': async ({ endereco }) => {
      const permitido = enderecoPermitido(endereco)
      if (!permitido) {
        throw new ErroDoApp('link-recusado', endereco)
      }
      await shell.openExternal(permitido)
      return true
    },
    'area:ler': () => lerArea(),
    'area:gravar': ({ texto }) => clipboard.writeText(texto)
  })

  const abrirJanela = () => {
    const nova = criarJanela(dados)
    janela = nova
    nova.webContents.on('did-start-navigation', (evento) => {
      if (evento.isMainFrame) {
        terminais.semTela()
      }
    })
    nova.webContents.on('render-process-gone', (_evento, { reason }) => {
      registrar('erro', 'tela-caiu', reason)
      if (reason !== 'clean-exit') {
        nova.reload()
      }
    })
    let liberado = false
    nova.on('close', (evento) => {
      if (liberado) {
        return
      }
      evento.preventDefault()
      void terminais.ocupados().then(async (ocupados) => {
        if (ocupados.length > 0) {
          const { response } = await dialog.showMessageBox(nova, {
            type: 'warning',
            message: textos.t('fechar.titulo'),
            detail: textos.t('fechar.detalhe', { count: ocupados.length }),
            buttons: [textos.t('fechar.sim'), textos.t('cancelar')],
            defaultId: 1,
            cancelId: 1,
            noLink: true
          })
          if (response !== 0) {
            return
          }
        }
        liberado = true
        terminais.encerrarTodos()
        nova.close()
      })
    })
    nova.on('closed', () => {
      janela = null
    })
  }
  abrirJanela()

  // No Mac, o app continua aberto sem janelas; clicar no ícone abre outra.
  app.on('activate', () => {
    if (!janela) {
      abrirJanela()
    }
  })
  app.on('second-instance', () => {
    if (janela?.isMinimized()) {
      janela.restore()
    }
    janela?.focus()
  })
}

// Dois apps gravando os mesmos dados se atropelariam.
if (app.requestSingleInstanceLock()) {
  // O menu padrão traz atalhos que brigam com o terminal, como Ctrl+R e Ctrl+W.
  Menu.setApplicationMenu(
    process.platform === 'darwin'
      ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }])
      : null
  )
  void app.whenReady().then(iniciar)
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit()
    }
  })
} else {
  app.quit()
}

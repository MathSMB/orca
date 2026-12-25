import { FitAddon } from '@xterm/addon-fit'
import { SearchAddon } from '@xterm/addon-search'
import { Unicode11Addon } from '@xterm/addon-unicode11'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { WebglAddon } from '@xterm/addon-webgl'
import { Terminal, type ITheme } from '@xterm/xterm'
import { ehLocal } from '../../comum/endereco'
import { todasAsAbas } from '../../comum/layout'
import { toast } from 'sonner'
import { app, useApp } from '../estado'
import { mandar, ouvir, pedir } from './sistema'
import { decidirTecla } from './teclas'
import { t } from './textos'

const escuro: ITheme = {
  background: '#0a0a0a',
  foreground: '#f0f0f0',
  cursor: '#f0f0f0',
  cursorAccent: '#0a0a0a',
  selectionBackground: '#4a4a4a',
  black: '#262626',
  red: '#f28b8b',
  green: '#86efac',
  yellow: '#eab308',
  blue: '#7ab7ff',
  magenta: '#d5a6ff',
  cyan: '#7fdbe0',
  white: '#d4d4d4',
  brightBlack: '#7c7c7c',
  brightRed: '#ffa8a8',
  brightGreen: '#b0f7c8',
  brightYellow: '#facc4b',
  brightBlue: '#a5cfff',
  brightMagenta: '#e5c8ff',
  brightCyan: '#a8ecef',
  brightWhite: '#ffffff'
}
const claro: ITheme = {
  background: '#ffffff',
  foreground: '#0a0a0a',
  cursor: '#0a0a0a',
  cursorAccent: '#ffffff',
  selectionBackground: '#cfe3fa',
  black: '#0a0a0a',
  red: '#b91c1c',
  green: '#147638',
  yellow: '#8a5a00',
  blue: '#0060b0',
  magenta: '#8a35b8',
  cyan: '#0e7078',
  white: '#696969',
  brightBlack: '#7a7a7a',
  brightRed: '#d32f2f',
  brightGreen: '#1a8c45',
  brightYellow: '#a26a00',
  brightBlue: '#0f75cf',
  brightMagenta: '#a14bd1',
  brightCyan: '#13848e',
  brightWhite: '#3d3d3d'
}
const marcas = {
  matchBackground: '#8a6a00',
  activeMatchBackground: '#c98a00',
  matchOverviewRuler: '#8a6a00',
  activeMatchColorOverviewRuler: '#c98a00'
}
const noEscuro = matchMedia('(prefers-color-scheme: dark)')

/**
 * Um terminal vive fora do React: trocar de aba ou mover o painel só muda o lugar do elemento na
 * página, sem perder o que está na tela.
 */
export class TerminalNaTela {
  readonly elemento = document.createElement('div')
  private readonly term: Terminal
  private readonly ajuste = new FitAddon()
  private readonly busca = new SearchAddon()
  private placaDeVideo: WebglAddon | null = null
  private shell = ''
  private aGuardar = 0
  private guardado = false
  private estado: 'novo' | 'abrindo' | 'aberto' | 'terminado' = 'novo'
  private readonly observador = new ResizeObserver(() => this.ajustar())

  constructor(
    readonly id: string,
    private readonly tarefaId: string,
    private readonly comeco: Comeco = {}
  ) {
    const { plataforma, windows, config } = app()
    this.elemento.className = 'h-full w-full overflow-hidden'
    this.term = new Terminal({
      allowProposedApi: true,
      fontFamily: "'Geist Mono', Consolas, Menlo, 'DejaVu Sans Mono', monospace",
      fontSize: config.fonteTerminal,
      lineHeight: 1.25,
      scrollback: 5000,
      cursorBlink: true,
      macOptionIsMeta: true,
      theme: noEscuro.matches ? escuro : claro,
      minimumContrastRatio: 4.5,
      linkHandler: { activate: (_evento, endereco) => abrirLink(endereco) },
      ...(plataforma === 'win32' ? { windowsPty: { backend: 'conpty', buildNumber: windows } } : {})
    })
    this.term.loadAddon(this.ajuste)
    this.term.loadAddon(new WebLinksAddon((_evento, endereco) => abrirLink(endereco)))
    this.term.loadAddon(this.busca)
    this.term.loadAddon(new Unicode11Addon())
    this.term.unicode.activeVersion = '11'
    this.ligarArquivos()
    this.term.onData((texto) => this.digitar(texto))
    this.term.onResize(({ cols, rows }) => {
      if (this.estado === 'aberto') {
        mandar('terminal:tamanho', { id, colunas: cols, linhas: rows })
      }
    })
    this.term.attachCustomKeyEventHandler((evento) => this.aoTeclar(evento))
    // O desenho usa a placa de vídeo, então o texto não está na página; isto serve aos testes.
    Object.assign(this.elemento, { lerTexto: () => this.texto() })
  }

  montar(lugar: HTMLElement): void {
    lugar.append(this.elemento)
    if (!this.term.element) {
      this.term.open(this.elemento)
    }
    this.ligarPlacaDeVideo()
    this.observador.observe(this.elemento)
    this.ajustar()
    clearTimeout(this.aGuardar)
    if (this.estado === 'novo') {
      void this.abrir()
    } else if (this.guardado) {
      void this.voltar()
    }
  }

  desmontar(): void {
    this.observador.disconnect()
    // O navegador aceita poucos desenhos por placa de vídeo; só os visíveis usam um.
    this.placaDeVideo?.dispose()
    this.placaDeVideo = null
    this.elemento.remove()
    // Trocar de aba e voltar logo não custa nada; escondido por mais tempo, ele para de receber.
    clearTimeout(this.aGuardar)
    this.aGuardar = window.setTimeout(() => {
      if (this.estado === 'aberto') {
        this.guardado = true
        mandar('terminal:guardar', { id: this.id })
      }
    }, 4000)
  }

  /** Volta de guardado: a foto do processo dos terminais substitui o que esta tela tinha. */
  private async voltar(): Promise<void> {
    this.guardado = false
    try {
      const { cols, rows } = this.term
      const pedido = { id: this.id, tarefaId: this.tarefaId, colunas: cols, linhas: rows }
      const { tela } = await pedir('terminal:abrir', pedido)
      this.term.reset()
      this.term.write(tela)
    } catch {
      this.caiu()
    }
  }

  destruir(): void {
    this.desmontar()
    clearTimeout(this.aGuardar)
    this.term.dispose()
  }

  focar(): void {
    this.term.focus()
  }

  receber(texto: string): void {
    this.term.write(texto, () => {
      mandar('terminal:recebi', { id: this.id, quantos: texto.length })
    })
  }

  /** O processo que guardava os terminais caiu; Enter abre outro. */
  caiu(): void {
    if (this.estado === 'aberto') {
      this.terminou(-1)
    }
  }

  terminou(codigo: number): void {
    this.estado = 'terminado'
    this.term.write(`\r\n\x1b[?25l\x1b[2m${t('terminal.fim', { codigo })}\x1b[0m`)
  }

  mudarFonte(tamanho: number): void {
    this.term.options.fontSize = tamanho
    this.ajustar()
  }

  mudarTema(): void {
    this.term.options.theme = noEscuro.matches ? escuro : claro
  }

  private async abrir(): Promise<void> {
    this.estado = 'abrindo'
    try {
      const { cols, rows } = this.term
      const aberto = await pedir('terminal:abrir', {
        id: this.id,
        tarefaId: this.tarefaId,
        colunas: cols,
        linhas: rows,
        ...this.paraOAgente()
      })
      if (aberto.antes) {
        this.term.write(`${aberto.antes}\x1b[0m\r\n\x1b[2m${t('terminal.antes')}\x1b[0m\r\n`)
      }
      if (aberto.tela) {
        this.term.write(aberto.tela)
      }
      this.estado = 'aberto'
      this.shell = aberto.shell
      app().definirShell(this.id, aberto.shell)
      if (this.comeco.inicial) {
        this.digitar(`${this.comeco.inicial}\r`)
      }
      if (this.comeco.sugerido) {
        this.digitar(this.comeco.sugerido)
      }
      this.comeco.sugerido = undefined
      // Só vale na primeira vez: reabrir este terminal não repete o pedido.
      this.comeco.inicial = undefined
      this.comeco.pedido = undefined
      if (this.term.cols !== cols || this.term.rows !== rows) {
        mandar('terminal:tamanho', {
          id: this.id,
          colunas: this.term.cols,
          linhas: this.term.rows
        })
      }
    } catch (erro) {
      this.estado = 'terminado'
      this.term.write(`\x1b[31m${t('terminal.falhou')}\x1b[0m\r\n${(erro as Error).message}`)
    }
  }

  /** Cola um pedido no agente e manda, como o usuário faria. */
  enviar(texto: string): void {
    this.escreverColado(texto)
    // O agente precisa de um instante para receber a colagem; sem isso, o Enter vira quebra de linha.
    setTimeout(() => this.digitar('\r'), 200)
  }

  escreverColado(texto: string): void {
    this.term.paste(texto)
    this.focar()
  }

  /** Transforma "src/a.ts:12:3" em link, só quando o arquivo existe na tarefa. */
  private ligarArquivos(): void {
    this.term.registerLinkProvider({
      provideLinks: (y, responder) => {
        const linha = this.term.buffer.active.getLine(y - 1)?.translateToString(true) ?? ''
        const vistos = [
          ...linha.matchAll(/(?:[a-z]:)?[\w@.~+\-/\\[\]()]*\w\.\w+(?::(\d+))?(?::(\d+))?/gi)
        ].slice(0, 20)
        if (vistos.length === 0) {
          responder(undefined)
          return
        }
        const caminhos = vistos.map((v) => v[0].replace(/(:\d+){1,2}$/, ''))
        pedir('arquivo:achar', { tarefaId: this.tarefaId, caminhos }).then(
          (achados) =>
            responder(
              vistos.flatMap((visto, i) => {
                const caminho = achados[i]
                return caminho
                  ? [
                      {
                        text: visto[0],
                        range: {
                          start: { x: visto.index + 1, y },
                          end: { x: visto.index + visto[0].length, y }
                        },
                        activate: () =>
                          app().abrirArquivo(caminho, {
                            linha: Number(visto[1] ?? 1),
                            coluna: Number(visto[2] ?? 1)
                          })
                      }
                    ]
                  : []
              })
            ),
          () => responder(undefined)
        )
      }
    })
  }

  buscar(texto: string, sentido: 'proxima' | 'anterior', aoDigitar = false): void {
    const opcoes = { incremental: aoDigitar, decorations: { ...marcas } }
    if (sentido === 'proxima') {
      this.busca.findNext(texto, opcoes)
    } else {
      this.busca.findPrevious(texto, opcoes)
    }
  }

  fecharBusca(): void {
    this.busca.clearDecorations()
    this.term.clearSelection()
    this.focar()
  }

  temSelecao = (): boolean => this.term.hasSelection()

  copiar(): void {
    mandar('area:gravar', { texto: this.term.getSelection() })
    this.term.clearSelection()
  }

  selecionarTudo(): void {
    this.term.selectAll()
  }

  limpar(): void {
    this.term.clear()
  }

  private paraOAgente(): { agente?: string; sessao?: string; pedido?: string } {
    const aba = todasAsAbas(app().layouts[this.tarefaId]!).find((a) => a.id === this.id)
    if (aba?.tipo !== 'terminal' || !aba.agente) {
      return {}
    }
    const { agente, sessao } = aba
    const { pedido } = this.comeco
    return { agente, ...(sessao ? { sessao } : {}), ...(pedido ? { pedido } : {}) }
  }

  private digitar(texto: string): void {
    if (this.estado === 'terminado') {
      if (texto === '\r') {
        this.term.reset()
        void this.abrir()
      }
      return
    }
    mandar('terminal:escrever', { id: this.id, texto })
  }

  private aoTeclar(evento: KeyboardEvent): boolean {
    const { plataforma } = app()
    const acao = decidirTecla(evento, plataforma === 'darwin', this.term.hasSelection())
    if (!acao || (acao === 'nova-linha' && !app().situacoes[this.id])) {
      return true
    }
    evento.preventDefault()
    if (evento.type === 'keydown') {
      if (acao === 'copiar') {
        mandar('area:gravar', { texto: this.term.getSelection() })
        this.term.clearSelection()
      } else if (acao === 'colar') {
        void this.colar()
      } else if (acao === 'nova-linha') {
        this.digitar('\x1b\r')
      } else {
        // O terminal do Windows entende \b como "apagar palavra"; os outros, Ctrl+W.
        this.digitar(plataforma === 'win32' ? '\b' : '\x17')
      }
    }
    return false
  }

  async colar(): Promise<void> {
    const texto = await pedir('area:ler')
    // O PowerShell não reconhece colagem marcada e rodaria linha por linha; com Ctrl+V, ele mesmo
    // lê a área de transferência e espera o Enter.
    if (/\n/.test(texto) && /PowerShell/.test(this.shell) && !this.term.modes.bracketedPasteMode) {
      this.digitar('\x16')
    } else if (texto) {
      this.term.paste(texto)
    }
  }

  private ligarPlacaDeVideo(): void {
    if (this.placaDeVideo) {
      return
    }
    try {
      const placa = new WebglAddon()
      placa.onContextLoss(() => {
        placa.dispose()
        this.placaDeVideo = null
      })
      this.term.loadAddon(placa)
      this.placaDeVideo = placa
    } catch {
      // Sem placa de vídeo, o terminal desenha do modo comum, só que mais devagar.
    }
  }

  private ajustar(): void {
    if (this.elemento.offsetWidth > 40 && this.elemento.offsetHeight > 30) {
      this.ajuste.fit()
    }
  }

  private texto(): string {
    const { active } = this.term.buffer
    const linhas: string[] = []
    for (let i = 0; i < active.length; i++) {
      const linha = active.getLine(i)
      const conteudo = linha?.translateToString(true) ?? ''
      if (linha?.isWrapped) {
        linhas[linhas.length - 1] += conteudo
      } else {
        linhas.push(conteudo)
      }
    }
    return linhas.join('\n').trimEnd()
  }
}

function abrirLink(endereco: string): void {
  // Servidor local abre ao lado do código; o resto, no navegador do usuário.
  if (URL.canParse(endereco) && ehLocal(new URL(endereco).hostname)) {
    app().abrirNavegador(endereco)
    return
  }
  pedir('link:abrir', { endereco }).catch(() => toast.error(t('link.recusado', { endereco })))
}

const todos = new Map<string, TerminalNaTela>()

export interface Comeco {
  inicial?: string | undefined
  sugerido?: string | undefined
  pedido?: string | undefined
}
/** O que cada terminal novo deve fazer assim que abrir. */
export const comecos = new Map<string, Comeco>()

export function pegarTerminal(id: string, tarefaId: string): TerminalNaTela {
  let terminal = todos.get(id)
  if (!terminal) {
    terminal = new TerminalNaTela(id, tarefaId, comecos.get(id))
    comecos.delete(id)
    todos.set(id, terminal)
  }
  return terminal
}

export function esquecerTerminal(id: string): void {
  todos.get(id)?.destruir()
  todos.delete(id)
}

/** Fora da carga do módulo porque depende do estado, que também depende deste arquivo. */
export function ligarTerminais(): void {
  ouvir('terminal:servidor', ({ endereco }) =>
    toast(t('navegador.servidor', { endereco: new URL(endereco).host }), {
      action: { label: t('abrir'), onClick: () => app().abrirNavegador(endereco) }
    })
  )
  ouvir('terminais:cairam', () => todos.forEach((terminal) => terminal.caiu()))
  ouvir('terminal:dados', ({ id, texto }) => todos.get(id)?.receber(texto))
  ouvir('terminal:fim', ({ id, codigo }) => {
    // Saiu por vontade própria (`exit`): a aba cumpriu seu papel.
    if (codigo === 0) {
      app().fecharAba(id)
    } else {
      todos.get(id)?.terminou(codigo)
    }
  })
  noEscuro.addEventListener('change', () => todos.forEach((terminal) => terminal.mudarTema()))
  useApp.subscribe((agora, antes) => {
    if (agora.config.fonteTerminal !== antes.config.fonteTerminal) {
      todos.forEach((terminal) => terminal.mudarFonte(agora.config.fonteTerminal))
    }
  })
}

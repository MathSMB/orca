import { SerializeAddon } from '@xterm/addon-serialize'
import { Terminal as TelaInvisivel } from '@xterm/headless'
import { execFile, fork } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import * as pty from 'node-pty'
import { acharAgente } from '../comum/agentes'
import { servidoresNoTexto } from '../comum/endereco'
import { ErroDoApp, type TerminalAberto } from '../comum/contrato'
import type { Agentes, Comando } from './agentes'
import { escolherShell } from './shell'
import { Vazao } from './vazao'

export interface AbrirTerminal {
  id: string
  colunas: number
  linhas: number
  /** A tarefa a que pertence. */
  dono?: string | undefined
  pasta?: string | undefined
  env?: Record<string, string>
  agente?: string | undefined
  /** Agente cadastrado pelo usuário, que não está na nossa lista. */
  proprio?: { nome: string; comando: string } | undefined
  pedido?: string | undefined
  sessao?: string | undefined
}

interface Vivo {
  dono: string | undefined
  processo: pty.IPty
  shell: string
  vazao: Vazao
  espelho: TelaInvisivel
  fotografo: SerializeAddon
  fila: string
  agendado: NodeJS.Timeout | null
  encerrando: boolean
  /** Escondido há um tempo: a saída fica só no espelho, e a tela pede uma foto ao voltar. */
  guardado: boolean
  servidores: Set<string>
  lendoServidor: boolean
}

type AoReceber = (id: string, texto: string) => void
type AoTerminar = (id: string, codigo: number) => void

const LINHAS_GUARDADAS = 5000

function ambiente(extra: Record<string, string> = {}): Record<string, string> {
  const limpo: Record<string, string> = {}
  for (const [nome, valor] of Object.entries(process.env)) {
    // Restos do Electron e de um Claude que tenha aberto o app confundem os programas de dentro.
    if (valor !== undefined && !/^(ELECTRON_|NODE_OPTIONS$|CLAUDECODE$|CLAUDE_CODE_)/.test(nome)) {
      limpo[nome] = valor
    }
  }
  // App aberto pelo ícone no Mac não tem idioma definido, e o shell quebraria os acentos.
  if (process.platform !== 'win32' && !limpo.LC_ALL && !limpo.LC_CTYPE && !limpo.LANG) {
    limpo.LC_CTYPE = process.platform === 'darwin' ? 'UTF-8' : 'C.UTF-8'
  }
  return {
    ...limpo,
    TERM: 'xterm-256color',
    COLORTERM: 'truecolor',
    TERM_PROGRAM: 'peixe-espada',
    ...extra
  }
}

export class Terminais {
  private readonly vivos = new Map<string, Vivo>()
  private temTela = true

  constructor(
    private readonly agentes: Agentes,
    private readonly aoReceber: AoReceber,
    private readonly aoTerminar: AoTerminar,
    private readonly aoServir: (id: string, endereco: string) => void
  ) {}

  async abrir(pedido: AbrirTerminal): Promise<TerminalAberto> {
    this.temTela = true
    const existente = this.vivos.get(pedido.id)
    if (existente) {
      return this.reanexar(pedido, existente)
    }
    const comando = pedido.agente
      ? this.agentes.preparar(pedido.id, pedido.agente, pedido)
      : undefined
    const espelho = new TelaInvisivel({
      cols: pedido.colunas,
      rows: pedido.linhas,
      scrollback: LINHAS_GUARDADAS,
      allowProposedApi: true
    })
    const fotografo = new SerializeAddon()
    espelho.loadAddon(fotografo)
    espelho.onBell(() => this.agentes.tocou(pedido.id))
    // OSC 9 é o pedido de notificação que alguns agentes usam no lugar da campainha.
    espelho.parser.registerOscHandler(9, (texto) => {
      if (!/^4;/.test(texto)) {
        this.agentes.tocou(pedido.id)
      }
      return false
    })
    const { processo, nome } = iniciar(pedido, comando)
    const vivo: Vivo = {
      dono: pedido.dono,
      processo,
      shell: comando ? (pedido.proprio ?? acharAgente(pedido.agente)!).nome : nome,
      vazao: new Vazao(
        () => vivo.processo.pause(),
        () => vivo.processo.resume()
      ),
      espelho,
      fotografo,
      fila: '',
      agendado: null,
      encerrando: false,
      guardado: false,
      servidores: new Set(),
      lendoServidor: false
    }
    this.vivos.set(pedido.id, vivo)
    this.acompanhar(pedido, vivo, !!comando)
    if (comando) {
      this.agentes.abriu(pedido.id, pedido.agente!, pedido.sessao)
      if (comando.colar) {
        this.colarQuandoPronto(vivo, comando.colar)
      }
    }
    return { shell: vivo.shell, tela: '' }
  }

  private acompanhar(pedido: AbrirTerminal, vivo: Vivo, comAgente: boolean): void {
    vivo.processo.onData((texto) => {
      vivo.fila += texto
      // Juntar por alguns milissegundos troca milhares de mensagens pequenas por poucas grandes.
      vivo.agendado ??= setTimeout(() => this.despachar(pedido.id, vivo), 4)
    })
    vivo.processo.onExit(({ exitCode }) => {
      this.despachar(pedido.id, vivo)
      if (comAgente) {
        this.agentes.saiu(pedido.id)
        if (!vivo.encerrando && this.virarShell(pedido, vivo)) {
          return
        }
      }
      this.vivos.delete(pedido.id)
      vivo.espelho.dispose()
      // Quem mandou encerrar já sabe; avisar faria a tela fechar uma aba que só foi dormir.
      if (!vivo.encerrando) {
        this.aoTerminar(pedido.id, exitCode)
      }
    })
  }

  /** Quando o agente sai, o mesmo terminal continua com o shell, na mesma pasta. */
  private virarShell(pedido: AbrirTerminal, vivo: Vivo): boolean {
    try {
      const { cols, rows } = vivo.processo
      const { processo, nome } = iniciar({ ...pedido, colunas: cols, linhas: rows })
      vivo.processo = processo
      vivo.shell = nome
      // Desfaz o que o agente ligou: mouse, colagem marcada, teclado estendido, cursor escondido.
      vivo.fila +=
        '\x1b[?1000l\x1b[?1002l\x1b[?1003l\x1b[?1006l\x1b[?2004l\x1b[<u\x1b[?25h\x1b[0m\r\n'
      this.acompanhar(pedido, vivo, false)
      return true
    } catch {
      return false
    }
  }

  private colarQuandoPronto(vivo: Vivo, texto: string): void {
    const inicio = Date.now()
    const conferir = setInterval(() => {
      if (vivo.espelho.modes.bracketedPasteMode) {
        clearInterval(conferir)
        setTimeout(() => vivo.processo.write(`\x1b[200~${texto}\x1b[201~`), 300)
        setTimeout(() => vivo.processo.write('\r'), 700)
      } else if (Date.now() - inicio > 60_000 || vivo.encerrando) {
        clearInterval(conferir)
      }
    }, 100)
  }

  private despachar(id: string, vivo: Vivo): void {
    if (vivo.agendado) {
      clearTimeout(vivo.agendado)
      vivo.agendado = null
    }
    const texto = vivo.fila
    vivo.fila = ''
    if (texto) {
      vivo.espelho.write(texto)
      this.notarServidor(id, vivo, texto)
      if (this.temTela && !vivo.guardado) {
        vivo.vazao.enviou(texto.length)
        this.aoReceber(id, texto)
      }
    }
  }

  /**
   * Um programa anunciou um servidor local; conta uma vez por endereço. Lê a tela pronta, sem a linha
   * do cursor: nela o endereço ainda pode estar sendo digitado, e a porta viria pela metade.
   */
  private notarServidor(id: string, vivo: Vivo, texto: string): void {
    if (vivo.lendoServidor || !texto.includes('://')) {
      return
    }
    vivo.lendoServidor = true
    setTimeout(() => {
      vivo.lendoServidor = false
      const { active } = vivo.espelho.buffer
      const cursor = active.baseY + active.cursorY
      const linhas: string[] = []
      for (let y = Math.max(0, cursor - 60); y < cursor; y++) {
        linhas.push(active.getLine(y)?.translateToString(true) ?? '')
      }
      for (const endereco of servidoresNoTexto(linhas.join('\n'))) {
        if (!vivo.servidores.has(endereco)) {
          vivo.servidores.add(endereco)
          this.aoServir(id, endereco)
        }
      }
    }, 300)
  }

  guardar(id: string): void {
    const vivo = this.vivos.get(id)
    if (vivo) {
      vivo.guardado = true
      vivo.vazao.zerar()
    }
  }

  private async reanexar(pedido: AbrirTerminal, vivo: Vivo): Promise<TerminalAberto> {
    // Enquanto a foto é feita, a saída espera na fila, para não chegar antes dela nem duas vezes.
    vivo.guardado = true
    vivo.vazao.zerar()
    this.despachar(pedido.id, vivo)
    let tela = ''
    // A foto só vale depois que o espelho terminar de ler tudo o que já chegou.
    await new Promise<void>((pronto) => {
      vivo.espelho.write('', () => {
        tela = vivo.fotografo.serialize()
        vivo.guardado = false
        pronto()
      })
    })
    this.tamanho(pedido.id, pedido.colunas, pedido.linhas)
    return { shell: vivo.shell, tela }
  }

  escrever(id: string, texto: string): void {
    this.vivos.get(id)?.processo.write(texto)
    this.agentes.digitou(id, texto)
  }

  tamanho(id: string, colunas: number, linhas: number): void {
    const vivo = this.vivos.get(id)
    if (vivo && (vivo.processo.cols !== colunas || vivo.processo.rows !== linhas)) {
      vivo.processo.resize(colunas, linhas)
      vivo.espelho.resize(colunas, linhas)
    }
  }

  recebi(id: string, quantos: number): void {
    this.vivos.get(id)?.vazao.desenhou(quantos)
  }

  /** A tela foi embora: sem ninguém para confirmar, os programas não podem ficar pausados. */
  semTela(): void {
    this.temTela = false
    for (const vivo of this.vivos.values()) {
      vivo.vazao.zerar()
    }
  }

  encerrar(id: string): void {
    const vivo = this.vivos.get(id)
    if (!vivo) {
      return
    }
    vivo.encerrando = true
    const { processo } = vivo
    processo.kill()
    if (process.platform !== 'win32') {
      setTimeout(() => {
        if (this.vivos.has(id)) {
          processo.kill('SIGKILL')
        }
      }, 2000).unref()
    }
  }

  /** Encerra os terminais de uma tarefa e espera que soltem a pasta, por até três segundos. */
  async encerrarDe(dono: string): Promise<void> {
    const ids = this.abertos(dono)
    ids.forEach((id) => this.encerrar(id))
    for (let i = 0; i < 60 && ids.some((id) => this.vivos.has(id)); i++) {
      await new Promise((pronto) => setTimeout(pronto, 50))
    }
  }

  encerrarTodos(): void {
    for (const id of this.vivos.keys()) {
      this.encerrar(id)
    }
  }

  abertos(dono?: string): string[] {
    return [...this.vivos].filter(([, v]) => !dono || v.dono === dono).map(([id]) => id)
  }

  processos(): { id: string; dono: string | null; pid: number }[] {
    return [...this.vivos].map(([id, v]) => ({ id, dono: v.dono ?? null, pid: v.processo.pid }))
  }

  /** O que está na tela de cada terminal, para mostrar de novo depois que ele não existir mais. */
  fotografar(dono?: string): Record<string, string> {
    const fotos = this.abertos(dono).map((id) => {
      const { fotografo } = this.vivos.get(id)!
      const opcoes = { excludeAltBuffer: true, excludeModes: true }
      const foto = fotografo.serialize({ ...opcoes, scrollback: 1000 })
      // Tela muito colorida pode pesar; nesse caso, só o que estava à vista.
      return [id, foto.length < 400_000 ? foto : fotografo.serialize({ ...opcoes, scrollback: 0 })]
    })
    return Object.fromEntries(fotos)
  }

  /** Terminais com algo além do shell. Se não der para saber, conta como ocupado. */
  async ocupados(ids = this.abertos()): Promise<string[]> {
    const respostas = await Promise.all(
      ids.map(async (id) => {
        const vivo = this.vivos.get(id)
        return vivo && (this.agentes.tem(id) || (await temFilhos(vivo.processo.pid))) ? id : null
      })
    )
    return respostas.filter((id) => id !== null)
  }
}

function iniciar(pedido: AbrirTerminal, comando?: Comando): { processo: pty.IPty; nome: string } {
  const shell = escolherShell({
    plataforma: process.platform,
    env: process.env,
    existe: existsSync
  })
  const programa = comando?.programa ?? shell.caminho
  try {
    const processo = pty.spawn(programa, comando?.args ?? shell.args, {
      name: 'xterm-256color',
      cols: pedido.colunas,
      rows: pedido.linhas,
      cwd: pedido.pasta && existsSync(pedido.pasta) ? pedido.pasta : homedir(),
      env: ambiente({ ...pedido.env, ...comando?.env })
    })
    return { processo, nome: shell.nome }
  } catch (erro) {
    throw new ErroDoApp('shell-nao-abriu', `${programa}: ${(erro as Error).message}`)
  }
}

function temFilhos(pid: number): Promise<boolean> {
  return process.platform === 'win32' ? temFilhosNoWindows(pid) : temFilhosNoUnix(pid)
}

function temFilhosNoUnix(pid: number): Promise<boolean> {
  return new Promise((responder) => {
    execFile('pgrep', ['-P', String(pid)], { timeout: 4000 }, (erro, saida) =>
      // O pgrep sai com 1 quando não encontra nada; outro código é falha.
      responder(erro ? erro.code !== 1 : saida.trim() !== '')
    )
  })
}

/**
 * Pergunta ao Windows quais programas usam este terminal, com o auxiliar que vem no node-pty.
 * Consultar pelo PowerShell levaria segundos.
 */
function temFilhosNoWindows(pid: number): Promise<boolean> {
  return new Promise((responder) => {
    const auxiliar = fork(
      createRequire(import.meta.url).resolve('node-pty/lib/conpty_console_list_agent.js'),
      [String(pid)],
      { silent: true, windowsHide: true }
    )
    const prazo = setTimeout(() => terminar(true), 4000)
    const terminar = (ocupado: boolean) => {
      clearTimeout(prazo)
      responder(ocupado)
      auxiliar.kill()
    }
    auxiliar.on('message', (m: { consoleProcessList?: number[] }) =>
      // A lista traz também o shell e o próprio auxiliar.
      terminar((m.consoleProcessList ?? [0]).some((p) => p !== pid && p !== auxiliar.pid))
    )
    auxiliar.on('error', () => terminar(true))
    auxiliar.on('exit', () => terminar(true))
  })
}

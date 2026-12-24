import { SerializeAddon } from '@xterm/addon-serialize'
import { Terminal as TelaInvisivel } from '@xterm/headless'
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import * as pty from 'node-pty'
import { ErroDoApp, type TerminalAberto } from '../comum/contrato'
import { escolherShell } from './shell'
import { Vazao } from './vazao'

export interface AbrirTerminal {
  id: string
  colunas: number
  linhas: number
  /** A tarefa a que pertence. */
  dono?: string
  pasta?: string
  env?: Record<string, string>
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
    private readonly aoReceber: AoReceber,
    private readonly aoTerminar: AoTerminar
  ) {}

  async abrir(pedido: AbrirTerminal): Promise<TerminalAberto> {
    this.temTela = true
    const existente = this.vivos.get(pedido.id)
    if (existente) {
      return this.reanexar(pedido, existente)
    }
    const shell = escolherShell({
      plataforma: process.platform,
      env: process.env,
      existe: existsSync
    })
    const pasta = pedido.pasta && existsSync(pedido.pasta) ? pedido.pasta : homedir()
    let processo: pty.IPty
    try {
      processo = pty.spawn(shell.caminho, shell.args, {
        name: 'xterm-256color',
        cols: pedido.colunas,
        rows: pedido.linhas,
        cwd: pasta,
        env: ambiente(pedido.env)
      })
    } catch (erro) {
      throw new ErroDoApp('shell-nao-abriu', `${shell.caminho}: ${(erro as Error).message}`)
    }
    const espelho = new TelaInvisivel({
      cols: pedido.colunas,
      rows: pedido.linhas,
      scrollback: LINHAS_GUARDADAS,
      allowProposedApi: true
    })
    const fotografo = new SerializeAddon()
    espelho.loadAddon(fotografo)
    const vivo: Vivo = {
      dono: pedido.dono,
      processo,
      shell: shell.nome,
      vazao: new Vazao(
        () => processo.pause(),
        () => processo.resume()
      ),
      espelho,
      fotografo,
      fila: '',
      agendado: null
    }
    this.vivos.set(pedido.id, vivo)
    processo.onData((texto) => {
      vivo.fila += texto
      // Juntar por alguns milissegundos troca milhares de mensagens pequenas por poucas grandes.
      vivo.agendado ??= setTimeout(() => this.despachar(pedido.id, vivo), 4)
    })
    processo.onExit(({ exitCode }) => {
      this.despachar(pedido.id, vivo)
      this.vivos.delete(pedido.id)
      espelho.dispose()
      this.aoTerminar(pedido.id, exitCode)
    })
    return { shell: shell.nome, tela: '' }
  }

  private despachar(id: string, vivo: Vivo): void {
    if (vivo.agendado) {
      clearTimeout(vivo.agendado)
      vivo.agendado = null
    }
    const texto = vivo.fila
    vivo.fila = ''
    if (texto) {
      if (this.temTela) {
        vivo.vazao.enviou(texto.length)
      }
      vivo.espelho.write(texto)
      this.aoReceber(id, texto)
    }
  }

  private async reanexar(pedido: AbrirTerminal, vivo: Vivo): Promise<TerminalAberto> {
    vivo.vazao.zerar()
    this.despachar(pedido.id, vivo)
    // A foto só vale depois que o espelho terminar de ler tudo o que já chegou.
    await new Promise<void>((pronto) => vivo.espelho.write('', pronto))
    const tela = vivo.fotografo.serialize()
    this.tamanho(pedido.id, pedido.colunas, pedido.linhas)
    return { shell: vivo.shell, tela }
  }

  escrever(id: string, texto: string): void {
    this.vivos.get(id)?.processo.write(texto)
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
    const ids = this.abertos().filter((id) => this.vivos.get(id)?.dono === dono)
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

  abertos(): string[] {
    return [...this.vivos.keys()]
  }

  /** Terminais com algo além do shell. Se não der para saber, conta como ocupado. */
  async ocupados(ids = this.abertos()): Promise<string[]> {
    const respostas = await Promise.all(
      ids.map(async (id) => {
        const vivo = this.vivos.get(id)
        return vivo && (await temFilhos(vivo.processo.pid)) ? id : null
      })
    )
    return respostas.filter((id) => id !== null)
  }
}

function temFilhos(pid: number): Promise<boolean> {
  const [programa, args] =
    process.platform === 'win32'
      ? [
          `${process.env.SystemRoot ?? 'C:\\Windows'}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`,
          [
            '-NoProfile',
            '-NonInteractive',
            '-Command',
            // O conhost acompanha todo terminal do Windows e não é trabalho do usuário.
            `@(Get-CimInstance Win32_Process -Filter "ParentProcessId=${pid}" | Where-Object Name -ne 'conhost.exe').Count`
          ]
        ]
      : ['pgrep', ['-P', String(pid)]]
  return new Promise((responder) => {
    execFile(programa as string, args as string[], { timeout: 4000 }, (erro, saida) => {
      if (process.platform === 'win32') {
        responder(erro ? true : saida.trim() !== '0')
      } else {
        // O pgrep sai com 1 quando não encontra nada; outro código é falha.
        responder(erro ? erro.code !== 1 : saida.trim() !== '')
      }
    })
  })
}

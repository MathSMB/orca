import { randomBytes, timingSafeEqual } from 'node:crypto'
import { chmodSync, writeFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { acharPrograma } from '../base/programas'
import {
  acharAgente,
  lerEntrada,
  lerGancho,
  separarComando,
  type EstadoDoAgente,
  type Situacao
} from '../comum/agentes'
import { ErroDoApp } from '../comum/contrato'

const GANCHOS = [
  'UserPromptSubmit',
  'PreToolUse',
  'PostToolUse',
  'PostToolUseFailure',
  'PermissionRequest',
  'Notification',
  'Stop',
  'StopFailure'
]
const LIMITE_DO_AVISO = 8 * 1024 * 1024

export interface Comando {
  programa: string
  args: string[] | string
  env: Record<string, string>
  /** Pedido que precisa ser colado, por não poder ir como argumento. */
  colar?: string
}

/** Abre agentes e acompanha o que cada um está fazendo. */
export class Agentes {
  private readonly situacoes = new Map<string, Situacao>()
  private readonly senha = randomBytes(24).toString('hex')
  private readonly servidor = createServer((pedido, resposta) => this.receber(pedido, resposta))
  private ajustes = ''

  constructor(
    private readonly pasta: string,
    private readonly aoMudar: (id: string, situacao: Situacao | null) => void
  ) {}

  /** Começa a ouvir os avisos e escreve o arquivo que só as sessões abertas por nós recebem. */
  async ligar(): Promise<void> {
    await new Promise<void>((pronto, falhou) => {
      this.servidor.once('error', falhou)
      this.servidor.listen(0, '127.0.0.1', pronto)
    })
    const { port } = this.servidor.address() as AddressInfo
    const gancho = {
      type: 'http',
      url: `http://127.0.0.1:${port}/claude`,
      timeout: 5,
      headers: { 'X-Peixe-Senha': '$PEIXE_SENHA', 'X-Peixe-Terminal': '$PEIXE_TERMINAL' },
      allowedEnvVars: ['PEIXE_SENHA', 'PEIXE_TERMINAL']
    }
    this.ajustes = join(this.pasta, 'claude-ajustes.json')
    const hooks = Object.fromEntries(GANCHOS.map((nome) => [nome, [{ hooks: [gancho] }]]))
    writeFileSync(this.ajustes, JSON.stringify({ hooks }, null, 2), { mode: 0o600 })
    chmodSync(this.ajustes, 0o600)
  }

  desligar(): void {
    this.servidor.close()
    this.servidor.closeAllConnections()
  }

  preparar(
    id: string,
    agenteId: string,
    {
      pedido,
      sessao,
      proprio
    }: {
      pedido?: string | undefined
      sessao?: string | undefined
      proprio?: { nome: string; comando: string } | undefined
    }
  ): Comando {
    const [nomeDoPrograma = '', ...fixos] = proprio ? separarComando(proprio.comando) : []
    const agente = proprio
      ? {
          id: agenteId,
          programa: nomeDoPrograma,
          comPedido: () => [],
          ...proprio,
          retomar: undefined
        }
      : acharAgente(agenteId)
    const programa = agente && acharPrograma(agente.programa)
    if (!agente || !programa) {
      throw new ErroDoApp('agente-ausente', agente?.nome ?? agenteId)
    }
    const args = agente.id === 'claude' ? ['--settings', this.ajustes] : fixos
    if (sessao && agente.retomar && /^[\w-]{8,64}$/.test(sessao)) {
      args.push(...agente.retomar(sessao))
    }
    const env = { PEIXE_TERMINAL: id, PEIXE_SENHA: this.senha }
    // Um traço no começo faria o pedido ser lido como opção do programa.
    const texto = pedido?.trim().replace(/^-/, ' -')
    if (proprio && texto) {
      // Não sabemos como este programa recebe pedidos; colar funciona em qualquer um.
      const base =
        process.platform === 'win32' ? naoUnix(programa, args) : peloShell(programa, args)
      return { ...base, env, colar: texto }
    }
    if (process.platform !== 'win32') {
      if (texto) {
        args.push(...agente.comPedido(texto))
      }
      return { ...peloShell(programa, args), env }
    }
    if (/\.exe$/i.test(programa)) {
      return { programa, args: texto ? [...args, ...agente.comPedido(texto)] : args, env }
    }
    // Atalhos .cmd passam pelo cmd.exe, que interpretaria símbolos do pedido; por isso ele é colado.
    return {
      ...peloCmd(programa, args),
      env,
      ...(texto ? { colar: texto } : {})
    }
  }

  abriu(id: string, agente: string, sessao?: string): void {
    this.definir(id, { agente, estado: 'aberto', desde: Date.now(), ...(sessao ? { sessao } : {}) })
  }

  saiu(id: string): void {
    if (this.situacoes.delete(id)) {
      this.aoMudar(id, null)
    }
  }

  digitou(id: string, texto: string): void {
    const antes = this.situacoes.get(id)
    if (antes) {
      this.definir(id, lerEntrada(antes, texto))
    }
  }

  /** A campainha do terminal é como os agentes sem ganchos chamam o usuário. */
  tocou(id: string): void {
    const antes = this.situacoes.get(id)
    if (antes && antes.agente !== 'claude' && antes.estado !== 'esperando') {
      this.definir(id, { ...antes, estado: 'esperando', desde: Date.now() })
    }
  }

  /** O chat já sabe em que pé está; aqui só passa a valer para o cartão, a aba e os avisos. */
  informar(id: string, estado: EstadoDoAgente, sessao: string | null): void {
    const antes = this.situacoes.get(id)
    if (antes) {
      this.definir(id, {
        agente: antes.agente,
        estado,
        desde: estado === antes.estado ? antes.desde : Date.now(),
        ...(sessao ? { sessao } : {})
      })
    }
  }

  tem = (id: string): boolean => this.situacoes.has(id)

  todas = (): Record<string, Situacao> => Object.fromEntries(this.situacoes)

  private definir(id: string, depois: Situacao): void {
    if (this.situacoes.get(id) !== depois) {
      this.situacoes.set(id, depois)
      this.aoMudar(id, depois)
    }
  }

  private receber(pedido: IncomingMessage, resposta: ServerResponse): void {
    const senha = Buffer.from(String(pedido.headers['x-peixe-senha'] ?? ''))
    const certa = Buffer.from(this.senha)
    if (
      pedido.method !== 'POST' ||
      senha.length !== certa.length ||
      !timingSafeEqual(senha, certa)
    ) {
      resposta.writeHead(403).end()
      pedido.resume()
      return
    }
    const partes: Buffer[] = []
    let tamanho = 0
    pedido.on('data', (parte: Buffer) => {
      tamanho += parte.length
      if (tamanho <= LIMITE_DO_AVISO) {
        partes.push(parte)
      }
    })
    pedido.on('end', () => {
      // Resposta vazia: o app só observa, nunca decide pelo agente.
      resposta.writeHead(200, { 'content-type': 'application/json' }).end('{}')
      const id = String(pedido.headers['x-peixe-terminal'] ?? '')
      const antes = this.situacoes.get(id)
      if (!antes || tamanho > LIMITE_DO_AVISO) {
        return
      }
      try {
        const gancho: unknown = JSON.parse(Buffer.concat(partes).toString('utf8'))
        if (gancho && typeof gancho === 'object') {
          this.definir(id, lerGancho(antes, gancho as Record<string, unknown>))
        }
      } catch {
        // Aviso ilegível não muda o que já sabemos.
      }
    })
  }
}

const naoUnix = (programa: string, args: string[]) =>
  /\.exe$/i.test(programa) ? { programa, args } : peloCmd(programa, args)

function peloCmd(programa: string, args: string[]): { programa: string; args: string } {
  const linha = [programa, ...args].map((a) => `"${a}"`).join(' ')
  return {
    programa: process.env.ComSpec ?? 'C:\\Windows\\System32\\cmd.exe',
    args: `/d /s /c "${linha}"`
  }
}

/** O Claude Code sem terminal. Os argumentos vêm só do app, nunca do que o usuário escreve. */
export function comandoDoClaude(args: string[]): {
  programa: string
  args: string[]
  literal: boolean
} {
  const claude = acharPrograma('claude')
  if (!claude) {
    throw new ErroDoApp('agente-ausente', 'Claude')
  }
  if (process.platform !== 'win32') {
    return { ...peloShell(claude, args), literal: false }
  }
  if (/\.exe$/i.test(claude)) {
    return { programa: claude, args, literal: false }
  }
  const { programa, args: linha } = peloCmd(claude, args)
  return { programa, args: [linha], literal: true }
}

/** Passa pelo shell do usuário só para carregar o ambiente dele (PATH, chaves). */
function peloShell(programa: string, args: string[]): { programa: string; args: string[] } {
  const shell = process.env.SHELL ?? ''
  // Os argumentos vão separados, sem virar texto: nada no pedido é interpretado.
  return /\/(bash|zsh)$/.test(shell)
    ? { programa: shell, args: ['-ilc', 'exec "$0" "$@"', programa, ...args] }
    : { programa, args }
}

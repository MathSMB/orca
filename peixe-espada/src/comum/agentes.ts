export interface Agente {
  id: string
  nome: string
  programa: string
  site: string
  /** Argumentos para começar já com um pedido. */
  comPedido: (pedido: string) => string[]
  /** Argumentos para continuar uma conversa. */
  retomar?: (sessao: string) => string[]
}

const solto = (pedido: string) => [pedido]
const interativo = (pedido: string) => ['-i', pedido]

export const agentes: Agente[] = [
  {
    id: 'claude',
    nome: 'Claude',
    programa: 'claude',
    site: 'https://code.claude.com/docs/en/setup',
    comPedido: solto,
    retomar: (sessao) => ['--resume', sessao]
  },
  {
    id: 'codex',
    nome: 'Codex',
    programa: 'codex',
    site: 'https://github.com/openai/codex',
    comPedido: solto
  },
  {
    id: 'gemini',
    nome: 'Gemini',
    programa: 'gemini',
    site: 'https://github.com/google-gemini/gemini-cli',
    comPedido: interativo
  },
  {
    id: 'opencode',
    nome: 'OpenCode',
    programa: 'opencode',
    site: 'https://opencode.ai',
    comPedido: (pedido) => ['--prompt', pedido]
  },
  {
    id: 'cursor',
    nome: 'Cursor',
    programa: 'cursor-agent',
    site: 'https://cursor.com/cli',
    comPedido: solto
  },
  {
    id: 'copilot',
    nome: 'Copilot',
    programa: 'copilot',
    site: 'https://github.com/github/copilot-cli',
    comPedido: interativo
  }
]

export const acharAgente = (id: string | undefined): Agente | undefined =>
  agentes.find((a) => a.id === id)

/** "aider --modelo x" vira programa e argumentos; aspas juntam palavras. */
export function separarComando(comando: string): string[] {
  return [...comando.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map((a) => a[1] ?? a[2] ?? a[3]!)
}

/**
 * `aberto` é o que dizemos quando não há como saber mais: o agente está ali, e só.
 * Informação errada é pior do que nenhuma.
 */
export type EstadoDoAgente = 'aberto' | 'trabalhando' | 'esperando' | 'pronto'

export interface Situacao {
  agente: string
  estado: EstadoDoAgente
  desde: number
  /** O passo atual, como "Edit Botao.tsx". */
  fazendo?: string
  sessao?: string
}

const texto = (valor: unknown): string => (typeof valor === 'string' ? valor : '')

export function descreverPasso(ferramenta: string, entrada: Record<string, unknown>): string {
  const arquivo = texto(entrada.file_path) || texto(entrada.notebook_path)
  const alvo = arquivo
    ? arquivo.split(/[\\/]/).at(-1)!
    : texto(entrada.description) || texto(entrada.pattern) || texto(entrada.command)
  return `${ferramenta} ${alvo.split('\n')[0]}`.trim().slice(0, 80)
}

/** Traduz um aviso dos ganchos do Claude Code para a situação do agente. */
export function lerGancho(antes: Situacao, gancho: Record<string, unknown>): Situacao {
  const ir = (estado: EstadoDoAgente, fazendo?: string): Situacao => ({
    agente: antes.agente,
    estado,
    desde: estado === antes.estado ? antes.desde : Date.now(),
    ...(fazendo ? { fazendo } : {}),
    ...(texto(gancho.session_id) || antes.sessao
      ? { sessao: texto(gancho.session_id) || antes.sessao! }
      : {})
  })
  const ferramenta = texto(gancho.tool_name)
  switch (gancho.hook_event_name) {
    case 'UserPromptSubmit':
      return ir('trabalhando')
    case 'PreToolUse':
      return ferramenta === 'AskUserQuestion'
        ? ir('esperando')
        : ir(
            'trabalhando',
            descreverPasso(ferramenta, (gancho.tool_input ?? {}) as Record<string, unknown>)
          )
    case 'PostToolUse':
    case 'PostToolUseFailure':
      return ir('trabalhando', antes.fazendo)
    case 'PermissionRequest':
      return ir('esperando', antes.fazendo)
    case 'Notification':
      // O aviso de "parado há um tempo" chega depois de terminar e não muda nada.
      return gancho.notification_type === 'permission_prompt' ||
        gancho.notification_type === 'elicitation_dialog'
        ? ir('esperando', antes.fazendo)
        : antes
    case 'Stop':
    case 'StopFailure':
      return ir('pronto')
    default:
      return antes
  }
}

/** Interromper com Esc ou Ctrl+C não gera aviso; sem isto, ficaria "trabalhando" para sempre. */
export function lerEntrada(antes: Situacao, digitado: string): Situacao {
  const interrompeu = digitado === '\x1b' || digitado === '\x03'
  const respondeu = antes.agente !== 'claude' && antes.estado === 'esperando'
  return (interrompeu && antes.estado !== 'pronto') || respondeu
    ? {
        agente: antes.agente,
        estado: 'aberto',
        desde: Date.now(),
        ...(antes.sessao ? { sessao: antes.sessao } : {})
      }
    : antes
}

import type { EstadoDoAgente } from './agentes'

export type Item =
  | { tipo: 'usuario'; id: string; texto: string }
  | { tipo: 'texto'; id: string; texto: string }
  | {
      tipo: 'ferramenta'
      id: string
      nome: string
      entrada: Record<string, unknown>
      resultado?: string
      falhou?: boolean
    }
  | { tipo: 'aviso'; id: string; texto: string }

export interface PedidoDePermissao {
  id: string
  ferramenta: string
  descricao: string
  entrada: Record<string, unknown>
  /** O que o Claude sugere liberar para não perguntar de novo. */
  sugestoes: unknown[]
}

export interface Uso {
  /** De 0 a 1. */
  sessao: number | null
  semana: number | null
}

export const modos = ['default', 'acceptEdits', 'plan'] as const
export type Modo = (typeof modos)[number]

/** Tudo da conversa menos os itens, que podem ser muitos. */
export interface Resumo {
  estado: EstadoDoAgente
  /** Resposta que ainda está chegando. */
  parcial: string
  permissao: PedidoDePermissao | null
  sessao: string | null
  modelo: string
  modo: Modo
  comandos: { nome: string; descricao: string }[]
  uso: Uso | null
}
export interface Conversa extends Resumo {
  itens: Item[]
}

export type MudancaNoChat = { item: Item } | { resumo: Partial<Resumo> }

export const conversaVazia = (sessao: string | null = null): Conversa => ({
  itens: [],
  estado: 'aberto',
  parcial: '',
  permissao: null,
  sessao,
  modelo: '',
  modo: 'default',
  comandos: [],
  uso: null
})

const LIMITE_DO_RESULTADO = 20_000
type Objeto = Record<string, unknown>
const objeto = (v: unknown): Objeto => (v && typeof v === 'object' ? (v as Objeto) : {})
const texto = (v: unknown): string => (typeof v === 'string' ? v : '')
const lista = (v: unknown): Objeto[] => (Array.isArray(v) ? v.map(objeto) : [])

function textoDoResultado(conteudo: unknown): string {
  const inteiro =
    typeof conteudo === 'string'
      ? conteudo
      : lista(conteudo)
          .map((c) => (c.type === 'text' ? texto(c.text) : `[${texto(c.type)}]`))
          .join('\n')
  return inteiro.length > LIMITE_DO_RESULTADO
    ? `${inteiro.slice(0, LIMITE_DO_RESULTADO)}\n…`
    : inteiro
}

/**
 * Lê uma mensagem do Claude Code e diz o que muda na conversa. Mensagem desconhecida não muda
 * nada: o programa ganha tipos novos com frequência.
 */
export function lerMensagem(conversa: Conversa, crua: unknown): MudancaNoChat[] {
  const m = objeto(crua)
  // O que acontece dentro de um subagente aparece só como o resultado dele.
  if (m.parent_tool_use_id || m.isSidechain || m.isMeta) {
    return []
  }
  const conteudo = objeto(m.message).content
  switch (m.type) {
    case 'system':
      return m.subtype === 'init'
        ? [{ resumo: { sessao: texto(m.session_id) || conversa.sessao, modelo: texto(m.model) } }]
        : []
    case 'stream_event': {
      const delta = objeto(objeto(m.event).delta)
      return delta.type === 'text_delta'
        ? [{ resumo: { parcial: conversa.parcial + texto(delta.text), estado: 'trabalhando' } }]
        : []
    }
    case 'assistant':
      return lista(conteudo).flatMap((c, i): MudancaNoChat[] => {
        const id = `${texto(m.uuid) || texto(objeto(m.message).id)}-${i}`
        if (c.type === 'text' && texto(c.text).trim()) {
          return [
            { item: { tipo: 'texto', id, texto: texto(c.text) } },
            { resumo: { parcial: '' } }
          ]
        }
        return c.type === 'tool_use'
          ? [
              {
                item: {
                  tipo: 'ferramenta',
                  id: texto(c.id),
                  nome: texto(c.name),
                  entrada: objeto(c.input)
                }
              },
              { resumo: { parcial: '' } }
            ]
          : []
      })
    case 'user':
      return lerDoUsuario(conversa, m, conteudo)
    case 'control_request': {
      const pedido = objeto(m.request)
      return pedido.subtype === 'can_use_tool'
        ? [
            {
              resumo: {
                estado: 'esperando',
                permissao: {
                  id: texto(m.request_id),
                  ferramenta: texto(pedido.tool_name),
                  descricao: texto(pedido.description),
                  entrada: objeto(pedido.input),
                  sugestoes: Array.isArray(pedido.permission_suggestions)
                    ? pedido.permission_suggestions
                    : []
                }
              }
            }
          ]
        : []
    }
    case 'control_cancel_request':
      return conversa.permissao?.id === m.request_id
        ? [{ resumo: { permissao: null, estado: 'trabalhando' } }]
        : []
    case 'control_response': {
      const comandos = lista(objeto(objeto(m.response).response).commands)
      return comandos.length > 0
        ? [
            {
              resumo: {
                comandos: comandos.map((c) => ({
                  nome: texto(c.name),
                  descricao: texto(c.description).slice(0, 160)
                }))
              }
            }
          ]
        : []
    }
    case 'rate_limit_event': {
      const janelas = objeto(objeto(m.rate_limit_info).unifiedWindows)
      const quanto = (nome: string) => {
        const { utilization } = objeto(janelas[nome])
        return typeof utilization === 'number' ? utilization : null
      }
      return [{ resumo: { uso: { sessao: quanto('five_hour'), semana: quanto('seven_day') } } }]
    }
    case 'result': {
      const erro = m.is_error || (typeof m.subtype === 'string' && m.subtype !== 'success')
      const motivo =
        texto(m.result) ||
        lista(m.errors)
          .map((e) => texto(e.message))
          .join('\n')
      return [
        // O que já tinha chegado de uma resposta interrompida não some.
        ...(conversa.parcial.trim()
          ? [
              {
                item: { tipo: 'texto' as const, id: `p-${texto(m.uuid)}`, texto: conversa.parcial }
              }
            ]
          : []),
        ...(erro && motivo
          ? [{ item: { tipo: 'aviso' as const, id: `r-${texto(m.uuid)}`, texto: motivo } }]
          : []),
        { resumo: { estado: 'pronto', parcial: '', permissao: null } }
      ]
    }
    default:
      return []
  }
}

function lerDoUsuario(conversa: Conversa, m: Objeto, conteudo: unknown): MudancaNoChat[] {
  const partes = typeof conteudo === 'string' ? [{ type: 'text', text: conteudo }] : lista(conteudo)
  return partes.flatMap((c: Objeto, i): MudancaNoChat[] => {
    if (c.type === 'tool_result') {
      const antes = conversa.itens.findLast(
        (item) => item.tipo === 'ferramenta' && item.id === c.tool_use_id
      )
      return antes?.tipo === 'ferramenta'
        ? [
            {
              item: {
                ...antes,
                resultado: textoDoResultado(c.content),
                ...(c.is_error ? { falhou: true } : {})
              }
            }
          ]
        : []
    }
    const escrito = texto(c.text).trim()
    // Textos entre marcas são recados internos do Claude Code, e não do usuário.
    return c.type === 'text' && escrito && !escrito.startsWith('<')
      ? [{ item: { tipo: 'usuario', id: `${texto(m.uuid)}-${i}`, texto: escrito } }]
      : []
  })
}

export function aplicar(conversa: Conversa, mudanca: MudancaNoChat): Conversa {
  if ('resumo' in mudanca) {
    return { ...conversa, ...mudanca.resumo }
  }
  const { item } = mudanca
  const onde = conversa.itens.findLastIndex((i) => i.id === item.id)
  return {
    ...conversa,
    itens: onde < 0 ? [...conversa.itens, item] : conversa.itens.with(onde, item)
  }
}

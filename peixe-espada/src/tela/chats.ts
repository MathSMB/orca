import { create } from 'zustand'
import { aplicar, type Conversa, type Uso } from '../comum/chat'
import { ErroDoApp } from '../comum/contrato'
import { app, mostrarErro } from './estado'
import { ouvir, pedir } from './lib/sistema'

interface Chats {
  conversas: Record<string, Conversa>
  /** O que está sendo escrito em cada chat; trocar de aba não apaga. */
  rascunhos: Record<string, string>
  uso: Uso | null
}
export const useChats = create<Chats>()(() => ({ conversas: {}, rascunhos: {}, uso: null }))

const guardar = (id: string, conversa: Conversa) =>
  useChats.setState((e) => ({
    conversas: { ...e.conversas, [id]: conversa },
    uso: conversa.uso ?? e.uso
  }))

/** O primeiro pedido dá nome à aba: com vários chats abertos, "Chat" não diz nada. */
export const tituloDoChat =
  (id: string) =>
  (e: Chats): string | undefined => {
    const primeiro = e.conversas[id]?.itens.find((i) => i.tipo === 'usuario')
    return primeiro?.tipo === 'usuario' ? primeiro.texto.split('\n')[0]!.slice(0, 40) : undefined
  }

export const definirRascunho = (id: string, texto: string): void =>
  useChats.setState((e) => ({ rascunhos: { ...e.rascunhos, [id]: texto } }))

export async function abrirChat(id: string, tarefaId: string, sessao?: string): Promise<void> {
  const antes = useChats.getState().conversas[id]
  const retomar = sessao ?? antes?.sessao
  guardar(
    id,
    await pedir('chat:abrir', {
      id,
      tarefaId,
      ...(retomar ? { sessao: retomar } : {}),
      ...(antes ? { modo: antes.modo } : {})
    })
  )
}

export async function enviarNoChat(id: string, tarefaId: string, texto: string): Promise<void> {
  try {
    await pedir('chat:enviar', { id, texto })
  } catch (erro) {
    if (erro instanceof ErroDoApp && erro.codigo === 'chat-fechado') {
      // O Claude saiu, mas a conversa está gravada: retoma e manda de novo.
      await abrirChat(id, tarefaId)
      await pedir('chat:enviar', { id, texto })
    } else {
      throw erro
    }
  }
}

export function ligarChats(): void {
  ouvir('chat:mudou', ({ id, mudancas }) => {
    const conversa = useChats.getState().conversas[id]
    if (conversa) {
      guardar(id, mudancas.reduce(aplicar, conversa))
    }
  })
  // O painel aberto percebe que a conversa sumiu e a abre de novo.
  ouvir('terminais:cairam', () => useChats.setState({ conversas: {} }))
}

/** A mesma conversa, no outro formato: o Claude retoma pela sessão. */
export async function trocarFormato(
  id: string,
  sessao: string,
  para: 'chat' | 'terminal'
): Promise<void> {
  try {
    await pedir(para === 'chat' ? 'terminal:encerrar' : 'chat:encerrar', { id })
    app().fecharAba(id)
    if (para === 'chat') {
      app().abrirChat({ sessao })
    } else {
      app().abrirTerminal({ agente: 'claude', sessao })
    }
  } catch (erro) {
    mostrarErro(erro)
  }
}

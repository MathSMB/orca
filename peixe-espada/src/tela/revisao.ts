import { toast } from 'sonner'
import { create } from 'zustand'
import { layoutVazio, novoId, todasAsAbas } from '../comum/layout'
import { enviarNoChat } from './chats'
import { app, mostrarErro } from './estado'
import { mostrarTerminal } from './lib/agentes'
import { pegarTerminal } from './lib/terminais'
import { t } from './lib/textos'

export interface Comentario {
  id: string
  caminho: string
  linha: number
  /** A linha comentada, para o agente achar o lugar mesmo se ela mudar de número. */
  trecho: string
  texto: string
}

const ONDE = 'comentarios'
const guardados = (): Record<string, Comentario[]> => {
  try {
    return JSON.parse(localStorage.getItem(ONDE) ?? '{}') as Record<string, Comentario[]>
  } catch {
    return {}
  }
}

export const useRevisao = create<{ comentarios: Record<string, Comentario[]> }>()(() => ({
  comentarios: guardados()
}))
useRevisao.subscribe(({ comentarios }) => localStorage.setItem(ONDE, JSON.stringify(comentarios)))

const mudar = (tarefaId: string, fazer: (lista: Comentario[]) => Comentario[]) =>
  useRevisao.setState(({ comentarios }) => ({
    comentarios: { ...comentarios, [tarefaId]: fazer(comentarios[tarefaId] ?? []) }
  }))

export const comentar = (tarefaId: string, comentario: Omit<Comentario, 'id'>): void =>
  mudar(tarefaId, (lista) => [...lista, { ...comentario, id: novoId() }])

export const apagarComentario = (tarefaId: string, id: string): void =>
  mudar(tarefaId, (lista) => lista.filter((c) => c.id !== id))

/** Leva um pedido ao agente que já está na tarefa; sem nenhum, abre um. */
export function pedirAoAgente(tarefaId: string, texto: string): boolean {
  const layout = app().layouts[tarefaId]
  const comAgente = todasAsAbas(layout ?? layoutVazio())
    .flatMap((a) => (app().situacoes[a.id] ? [{ id: a.id, ...app().situacoes[a.id]! }] : []))
    .toSorted((a, b) => b.desde - a.desde)
  const livre = comAgente.find((a) => a.estado !== 'trabalhando') ?? comAgente[0]
  if (livre) {
    mostrarTerminal(livre.id)
    if (todasAsAbas(layout!).some((a) => a.id === livre.id && a.tipo === 'chat')) {
      enviarNoChat(livre.id, tarefaId, texto).catch(mostrarErro)
    } else {
      pegarTerminal(livre.id, tarefaId).enviar(texto)
    }
    return true
  }
  const { config, instalados } = app()
  const agente = instalados.includes(config.agentePreferido)
    ? config.agentePreferido
    : instalados[0]
  if (!agente) {
    toast.error(t('agente.nenhumInstalado'))
    return false
  }
  app().abrirTerminal({ agente, pedido: texto })
  return true
}

export function enviarComentarios(tarefaId: string): void {
  const lista = useRevisao.getState().comentarios[tarefaId] ?? []
  const texto = [
    t('revisao.pedido'),
    ...lista.map((c) => `${c.caminho}:${c.linha}\n> ${c.trecho.trim()}\n${c.texto}`)
  ].join('\n\n')
  if (lista.length > 0 && pedirAoAgente(tarefaId, texto)) {
    mudar(tarefaId, () => [])
  }
}

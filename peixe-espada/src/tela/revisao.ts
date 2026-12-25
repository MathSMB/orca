import { create } from 'zustand'
import { novoId, todasAsAbas } from '../comum/layout'
import { app } from './estado'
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

/** Leva os comentários ao agente que já está na tarefa; sem nenhum, abre um. */
export function enviarComentarios(tarefaId: string): void {
  const lista = useRevisao.getState().comentarios[tarefaId] ?? []
  const layout = app().layouts[tarefaId]
  if (lista.length === 0 || !layout) {
    return
  }
  const texto = [
    t('revisao.pedido'),
    ...lista.map((c) => `${c.caminho}:${c.linha}\n> ${c.trecho.trim()}\n${c.texto}`)
  ].join('\n\n')
  const comAgente = todasAsAbas(layout)
    .flatMap((a) => (app().situacoes[a.id] ? [{ id: a.id, ...app().situacoes[a.id]! }] : []))
    .toSorted((a, b) => b.desde - a.desde)
  const livre = comAgente.find((a) => a.estado !== 'trabalhando') ?? comAgente[0]
  if (livre) {
    mostrarTerminal(livre.id)
    pegarTerminal(livre.id, tarefaId).enviar(texto)
  } else {
    const { config, instalados } = app()
    const agente = instalados.includes(config.agentePreferido)
      ? config.agentePreferido
      : instalados[0]
    app().abrirTerminal(agente ? { agente, pedido: texto } : {})
    if (!agente) {
      return
    }
  }
  mudar(tarefaId, () => [])
}

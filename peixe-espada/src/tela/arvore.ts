import { create } from 'zustand'
import type { Entrada } from '../comum/contrato'
import { mostrarErro } from './estado'
import { documentosAbertos } from './lib/documentos'
import { pedir } from './lib/sistema'

/** O que o explorador já leu, por tarefa. A raiz é a pasta de nome vazio. */
interface Arvore {
  pastas: Record<string, Entrada[]>
  abertas: Record<string, true>
}
const vazia: Arvore = { pastas: {}, abertas: { '': true } }

export const useArvore = create<{ porTarefa: Record<string, Arvore> }>()(() => ({ porTarefa: {} }))

export const arvoreDe = (tarefaId: string): Arvore =>
  useArvore.getState().porTarefa[tarefaId] ?? vazia

function mudar(tarefaId: string, mudanca: (a: Arvore) => Partial<Arvore>): void {
  useArvore.setState(({ porTarefa }) => {
    const antes = porTarefa[tarefaId] ?? vazia
    return { porTarefa: { ...porTarefa, [tarefaId]: { ...antes, ...mudanca(antes) } } }
  })
}

export const juntar = (pasta: string, nome: string): string => (pasta ? `${pasta}/${nome}` : nome)
export const pastaDe = (caminho: string): string => caminho.split('/').slice(0, -1).join('/')

export async function lerPasta(tarefaId: string, pasta: string): Promise<void> {
  const itens = await pedir('arquivo:listar', { tarefaId, pasta }).catch(() => null)
  mudar(tarefaId, (a) => {
    if (itens) {
      return { pastas: { ...a.pastas, [pasta]: itens } }
    }
    // A pasta sumiu: esquece dela e do que havia dentro.
    const resta = <T>(mapa: Record<string, T>) =>
      Object.fromEntries(
        Object.entries(mapa).filter(([p]) => p !== pasta && !p.startsWith(`${pasta}/`))
      )
    return pasta ? { pastas: resta(a.pastas), abertas: resta(a.abertas) } : {}
  })
}

/** Observa o que está à vista: pastas abertas no explorador e as dos arquivos em edição. */
export function observar(tarefaId: string): void {
  const pastas = new Set([
    ...Object.keys(arvoreDe(tarefaId).abertas),
    ...documentosAbertos(tarefaId).map((d) => pastaDe(d.caminho))
  ])
  pedir('arquivo:observar', { tarefaId, pastas: [...pastas].slice(0, 500) }).catch(() => {})
}

export function alternarPasta(tarefaId: string, pasta: string, abrir?: boolean): void {
  const aberta = !!arvoreDe(tarefaId).abertas[pasta]
  if (abrir === aberta) {
    return
  }
  mudar(tarefaId, (a) => {
    const { [pasta]: _, ...outras } = a.abertas
    return { abertas: aberta ? outras : { ...outras, [pasta]: true } }
  })
  if (!aberta) {
    void lerPasta(tarefaId, pasta)
  }
  observar(tarefaId)
}

export function iniciarArvore(tarefaId: string): void {
  for (const pasta of Object.keys(arvoreDe(tarefaId).abertas)) {
    void lerPasta(tarefaId, pasta)
  }
  observar(tarefaId)
}

export interface LinhaDaArvore {
  caminho: string
  nome: string
  pasta: boolean
  nivel: number
}

/** A árvore em forma de lista, só com o que está visível. */
export function linhasVisiveis({ pastas, abertas }: Arvore): LinhaDaArvore[] {
  const linhas: LinhaDaArvore[] = []
  const descer = (pasta: string, nivel: number) => {
    for (const item of pastas[pasta] ?? []) {
      const caminho = juntar(pasta, item.nome)
      linhas.push({ caminho, nome: item.nome, pasta: item.pasta, nivel })
      if (item.pasta && abertas[caminho]) {
        descer(caminho, nivel + 1)
      }
    }
  }
  descer('', 0)
  return linhas
}

export async function mexer(fazer: () => Promise<unknown>, ...atualizar: [string, string][]) {
  try {
    await fazer()
    await Promise.all(atualizar.map(([tarefaId, pasta]) => lerPasta(tarefaId, pasta)))
    return true
  } catch (erro) {
    mostrarErro(erro)
    return false
  }
}

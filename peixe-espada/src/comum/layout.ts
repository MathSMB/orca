import { z } from 'zod'

/**
 * A área central é uma árvore. Cada ponta é um grupo de abas; cada divisão tem dois lados.
 * As funções daqui não mudam o que recebem: devolvem outra árvore.
 */

const id = z.string().regex(/^[\w-]{1,64}$/)

export const esquemaAba = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('terminal'),
    id,
    titulo: z.string().optional(),
    agente: z.string().optional(),
    /** Conversa a retomar se o agente não estiver mais aberto. */
    sessao: z.string().optional()
  }),
  z.object({
    tipo: z.literal('arquivo'),
    id,
    caminho: z.string(),
    /** Aba de prévia: a próxima abertura a substitui, como no VS Code. */
    previa: z.boolean().optional()
  }),
  z.object({
    tipo: z.literal('mudanca'),
    id,
    caminho: z.string(),
    contra: z.enum(['indice', 'ultimo', 'base']),
    /** O nome de antes, quando o arquivo foi renomeado. */
    antigo: z.string().optional(),
    previa: z.boolean().optional()
  }),
  z.object({ tipo: z.literal('revisao'), id }),
  z.object({ tipo: z.literal('navegador'), id, endereco: z.string() }),
  z.object({
    tipo: z.literal('chat'),
    id,
    titulo: z.string().optional(),
    sessao: z.string().optional()
  })
])
export type Aba = z.infer<typeof esquemaAba>

export interface Grupo {
  tipo: 'grupo'
  id: string
  abas: Aba[]
  /** Da mais recente à mais antiga; a primeira é a que aparece. */
  usadas: string[]
}
export interface Divisao {
  tipo: 'divisao'
  id: string
  direcao: 'lado' | 'baixo'
  /** Quanto do espaço fica com o lado `a`, de 0 a 1. */
  parte: number
  a: No
  b: No
}
export type No = Grupo | Divisao
export interface Layout {
  raiz: No
  foco: string
}
export type Borda = 'esquerda' | 'direita' | 'cima' | 'baixo'

const esquemaNo: z.ZodType<No> = z.lazy(() =>
  z.discriminatedUnion('tipo', [
    z.object({
      tipo: z.literal('grupo'),
      id,
      abas: z.array(esquemaAba),
      usadas: z.array(id)
    }),
    z.object({
      tipo: z.literal('divisao'),
      id,
      direcao: z.enum(['lado', 'baixo']),
      parte: z.number().min(0.05).max(0.95),
      a: esquemaNo,
      b: esquemaNo
    })
  ])
)
const esquemaLayout = z.object({ raiz: esquemaNo, foco: id })

export const novoId = (): string => crypto.randomUUID().slice(0, 13)

const grupoCom = (abas: Aba[]): Grupo => ({
  tipo: 'grupo',
  id: novoId(),
  abas,
  usadas: abas.map((a) => a.id)
})

export function layoutVazio(): Layout {
  const raiz = grupoCom([])
  return { raiz, foco: raiz.id }
}

/** Layout guardado pode vir de outra versão do app; se não servir, começa vazio. */
export function lerLayout(guardado: unknown): Layout {
  const lido = esquemaLayout.safeParse(guardado)
  return lido.success ? arrumar(lido.data) : layoutVazio()
}

export function grupos(no: No): Grupo[] {
  return no.tipo === 'grupo' ? [no] : [...grupos(no.a), ...grupos(no.b)]
}

export const todasAsAbas = (layout: Layout): Aba[] => grupos(layout.raiz).flatMap((g) => g.abas)

export function abaVisivel(grupo: Grupo): Aba | undefined {
  return grupo.abas.find((a) => a.id === grupo.usadas[0]) ?? grupo.abas[0]
}

export const grupoComFoco = (layout: Layout): Grupo =>
  grupos(layout.raiz).find((g) => g.id === layout.foco) ?? grupos(layout.raiz)[0]!

export const grupoDaAba = (layout: Layout, abaId: string): Grupo | undefined =>
  grupos(layout.raiz).find((g) => g.abas.some((a) => a.id === abaId))

function trocarGrupo(no: No, grupoId: string, trocar: (g: Grupo) => No): No {
  if (no.tipo === 'grupo') {
    return no.id === grupoId ? trocar(no) : no
  }
  const a = trocarGrupo(no.a, grupoId, trocar)
  const b = trocarGrupo(no.b, grupoId, trocar)
  return a === no.a && b === no.b ? no : { ...no, a, b }
}

function semVazios(no: No): No | null {
  if (no.tipo === 'grupo') {
    return no.abas.length > 0 ? no : null
  }
  const a = semVazios(no.a)
  const b = semVazios(no.b)
  if (!a || !b) {
    return a ?? b
  }
  return a === no.a && b === no.b ? no : { ...no, a, b }
}

/** Remove grupos vazios e garante que o foco aponte para um grupo que existe. */
function arrumar(layout: Layout): Layout {
  const antes = grupos(layout.raiz).map((g) => g.id)
  const raiz = semVazios(layout.raiz) ?? layoutVazio().raiz
  const restantes = new Set(grupos(raiz).map((g) => g.id))
  if (restantes.has(layout.foco)) {
    return raiz === layout.raiz ? layout : { raiz, foco: layout.foco }
  }
  // O foco vai para o grupo vizinho do que sumiu, e não para o primeiro da tela.
  const posicao = antes.indexOf(layout.foco)
  const vizinho =
    antes.slice(posicao + 1).find((g) => restantes.has(g)) ??
    antes.slice(0, Math.max(0, posicao)).findLast((g) => restantes.has(g))
  return { raiz, foco: vizinho ?? grupos(raiz)[0]!.id }
}

export function ativarAba(layout: Layout, abaId: string): Layout {
  const grupo = grupoDaAba(layout, abaId)
  if (!grupo) {
    return layout
  }
  const raiz = trocarGrupo(layout.raiz, grupo.id, (g) => ({
    ...g,
    usadas: [abaId, ...g.usadas.filter((u) => u !== abaId)]
  }))
  return { raiz, foco: grupo.id }
}

export function focarGrupo(layout: Layout, grupoId: string): Layout {
  const existe = grupos(layout.raiz).some((g) => g.id === grupoId)
  return !existe || layout.foco === grupoId ? layout : { ...layout, foco: grupoId }
}

export function abrirAba(
  layout: Layout,
  aba: Aba,
  onde: { grupoId?: string; indice?: number } = {}
): Layout {
  const alvo = grupos(layout.raiz).find((g) => g.id === onde.grupoId) ?? grupoComFoco(layout)
  const raiz = trocarGrupo(layout.raiz, alvo.id, (g) => {
    const visivel = abaVisivel(g)
    const previa =
      'previa' in aba && aba.previa ? g.abas.findIndex((a) => 'previa' in a && a.previa) : -1
    const abas = [...g.abas]
    if (previa >= 0) {
      const [antiga] = abas.splice(previa, 1, aba)
      return { ...g, abas, usadas: [aba.id, ...g.usadas.filter((u) => u !== antiga!.id)] }
    }
    const indice = onde.indice ?? (visivel ? g.abas.indexOf(visivel) + 1 : 0)
    abas.splice(indice, 0, aba)
    return { ...g, abas, usadas: [aba.id, ...g.usadas] }
  })
  return { raiz, foco: alvo.id }
}

function tirarAba(layout: Layout, abaId: string): No {
  const grupo = grupoDaAba(layout, abaId)
  return grupo
    ? trocarGrupo(layout.raiz, grupo.id, (g) => ({
        ...g,
        abas: g.abas.filter((a) => a.id !== abaId),
        usadas: g.usadas.filter((u) => u !== abaId)
      }))
    : layout.raiz
}

export function fecharAba(layout: Layout, abaId: string): Layout {
  return arrumar({ ...layout, raiz: tirarAba(layout, abaId) })
}

export function trocarAba(layout: Layout, abaId: string, trocar: (aba: Aba) => Aba): Layout {
  const grupo = grupoDaAba(layout, abaId)
  if (!grupo) {
    return layout
  }
  const raiz = trocarGrupo(layout.raiz, grupo.id, (g) => ({
    ...g,
    abas: g.abas.map((a) => (a.id === abaId ? { ...trocar(a), id: abaId } : a))
  }))
  return { ...layout, raiz }
}

export function dividir(layout: Layout, grupoId: string, borda: Borda, aba: Aba): Layout {
  if (!grupos(layout.raiz).some((g) => g.id === grupoId)) {
    return abrirAba(layout, aba)
  }
  const novo = grupoCom([aba])
  const antes = borda === 'esquerda' || borda === 'cima'
  const raiz = trocarGrupo(layout.raiz, grupoId, (g) => ({
    tipo: 'divisao',
    id: novoId(),
    direcao: borda === 'esquerda' || borda === 'direita' ? 'lado' : 'baixo',
    parte: 0.5,
    a: antes ? novo : g,
    b: antes ? g : novo
  }))
  return arrumar({ raiz, foco: novo.id })
}

/** Leva uma aba para outra posição, outro grupo ou uma divisão nova. */
export function moverAba(
  layout: Layout,
  abaId: string,
  destino: { grupoId: string; indice?: number; borda?: Borda }
): Layout {
  const origem = grupoDaAba(layout, abaId)
  const alvo = grupos(layout.raiz).find((g) => g.id === destino.grupoId)
  const aba = origem?.abas.find((a) => a.id === abaId)
  if (!origem || !alvo || !aba) {
    return layout
  }
  if (destino.borda) {
    // Dividir um grupo com sua única aba não muda nada.
    return origem === alvo && origem.abas.length === 1
      ? layout
      : dividir({ ...layout, raiz: tirarAba(layout, abaId) }, alvo.id, destino.borda, aba)
  }
  let indice = destino.indice ?? alvo.abas.length
  // Ao sair do lugar, a aba puxa as seguintes uma casa para trás.
  if (origem === alvo && origem.abas.indexOf(aba) < indice) {
    indice--
  }
  const semAba = { ...layout, raiz: tirarAba(layout, abaId) }
  return arrumar(abrirAba(semAba, firme(aba), { grupoId: alvo.id, indice }))
}

/** Mexer numa aba de prévia mostra que o usuário quer ficar com ela. */
export const firme = (aba: Aba): Aba => ('previa' in aba ? { ...aba, previa: false } : aba)

export function redimensionar(layout: Layout, divisaoId: string, parte: number): Layout {
  const mudar = (no: No): No => {
    if (no.tipo === 'grupo') {
      return no
    }
    return no.id === divisaoId
      ? { ...no, parte: Math.min(0.9, Math.max(0.1, parte)) }
      : { ...no, a: mudar(no.a), b: mudar(no.b) }
  }
  return { ...layout, raiz: mudar(layout.raiz) }
}

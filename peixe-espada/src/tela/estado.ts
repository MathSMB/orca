import { toast } from 'sonner'
import { create } from 'zustand'
import { ErroDoApp, esquemaConfig, type Config, type Inicio, type Lista } from '../comum/contrato'
import {
  abrirAba,
  abaVisivel,
  dividir,
  fecharAba,
  grupoComFoco,
  grupoDaAba,
  layoutVazio,
  lerLayout,
  novoId,
  todasAsAbas,
  type Aba,
  type Borda,
  type Layout
} from '../comum/layout'
import { pedir } from './lib/sistema'
import { comandosIniciais, esquecerTerminal } from './lib/terminais'
import { mudarIdioma, t, textos } from './lib/textos'

export type Dialogo =
  | { tipo: 'nova-tarefa'; projetoId?: string }
  | { tipo: 'renomear-tarefa'; id: string }
  | { tipo: 'apagar-tarefa'; id: string }
  | { tipo: 'clonar' }
  | { tipo: 'projeto'; id: string }

interface EstadoDoApp extends Omit<Inicio, 'layouts' | 'tarefaAtiva'> {
  ativa: string | null
  layouts: Record<string, Layout>
  shells: Record<string, string>
  dialogo: Dialogo | null
  definirShell(id: string, shell: string): void
  mudarConfig(mudanca: Partial<Config>): Promise<void>
  receberLista(lista: Lista): void
  ativar(tarefaId: string | null): void
  ativarNova(tarefaId: string): void
  mudarLayout(mudar: (layout: Layout) => Layout, tarefaId?: string): void
  abrirTerminal(onde?: { grupoId?: string; borda?: Borda; inicial?: string }): void
  fecharAba(abaId: string): void
  reabrirAba(): void
  abrirDialogo(dialogo: Dialogo | null): void
}

const fechadas = new Map<string, Aba[]>()
const aGravar = new Map<string, number>()

function gravarLayout(tarefaId: string): void {
  clearTimeout(aGravar.get(tarefaId))
  aGravar.set(
    tarefaId,
    setTimeout(() => {
      const layout = app().layouts[tarefaId]
      if (layout) {
        pedir('layout:gravar', { tarefaId, layout }).catch(() => {})
      }
    }, 250)
  )
}

export const useApp = create<EstadoDoApp>()((set, get) => ({
  config: esquemaConfig.parse({}),
  idioma: 'pt-BR',
  plataforma: 'linux',
  windows: 0,
  versao: '',
  projetos: [],
  tarefas: [],
  ativa: null,
  layouts: {},
  shells: {},
  dialogo: null,

  definirShell: (id, shell) => set((e) => ({ shells: { ...e.shells, [id]: shell } })),

  async mudarConfig(mudanca) {
    set((e) => ({ config: { ...e.config, ...mudanca } }))
    const { config, idioma } = await pedir('config:gravar', mudanca)
    mudarIdioma(idioma)
    set({ config, idioma })
  },

  receberLista({ projetos, tarefas }) {
    const vivas = new Set(tarefas.map((x) => x.id))
    for (const [tarefaId, layout] of Object.entries(get().layouts)) {
      if (!vivas.has(tarefaId)) {
        todasAsAbas(layout).forEach((aba) => esquecerTerminal(aba.id))
      }
    }
    set((e) => ({
      projetos,
      tarefas,
      layouts: Object.fromEntries(Object.entries(e.layouts).filter(([id]) => vivas.has(id)))
    }))
    const { ativa } = get()
    if (!ativa || !vivas.has(ativa)) {
      get().ativar(tarefas[0]?.id ?? null)
    }
  },

  ativar(tarefaId) {
    set({ ativa: tarefaId })
    if (!tarefaId) {
      return
    }
    void pedir('tarefa:ativar', { id: tarefaId })
    if (!get().layouts[tarefaId]) {
      // Primeira visita: já começa com um terminal, pronto para usar.
      set((e) => ({ layouts: { ...e.layouts, [tarefaId]: layoutVazio() } }))
      get().abrirTerminal()
    }
  },

  /** Tarefa recém-criada: o primeiro terminal roda a preparação do projeto. */
  ativarNova(tarefaId) {
    const { projetoId } = get().tarefas.find((x) => x.id === tarefaId)!
    const preparar = get()
      .projetos.find((p) => p.id === projetoId)!
      .preparar.trim()
    set((e) => ({ ativa: tarefaId, layouts: { ...e.layouts, [tarefaId]: layoutVazio() } }))
    get().abrirTerminal({ inicial: preparar.replaceAll(/\r?\n/g, '\r') })
    get().ativar(tarefaId)
  },

  mudarLayout(mudar, tarefaId = get().ativa ?? undefined) {
    const antes = tarefaId && get().layouts[tarefaId]
    if (!tarefaId || !antes) {
      return
    }
    const depois = mudar(antes)
    if (depois !== antes) {
      set((e) => ({ layouts: { ...e.layouts, [tarefaId]: depois } }))
      gravarLayout(tarefaId)
    }
  },

  abrirTerminal({ grupoId, borda, inicial } = {}) {
    const aba: Aba = { tipo: 'terminal', id: novoId() }
    if (inicial) {
      comandosIniciais.set(aba.id, inicial)
    }
    get().mudarLayout((l) =>
      borda
        ? dividir(l, grupoId ?? grupoComFoco(l).id, borda, aba)
        : abrirAba(l, aba, { ...(grupoId ? { grupoId } : {}) })
    )
  },

  fecharAba(abaId) {
    for (const [tarefaId, layout] of Object.entries(get().layouts)) {
      const aba = grupoDaAba(layout, abaId)?.abas.find((a) => a.id === abaId)
      if (aba) {
        if (aba.tipo === 'terminal') {
          void pedir('terminal:encerrar', { id: abaId })
          esquecerTerminal(abaId)
        } else {
          fechadas.set(tarefaId, [...(fechadas.get(tarefaId) ?? []), aba].slice(-20))
        }
        get().mudarLayout((l) => fecharAba(l, abaId), tarefaId)
      }
    }
  },

  reabrirAba() {
    const aba = fechadas.get(get().ativa ?? '')?.pop()
    if (aba) {
      get().mudarLayout((l) => abrirAba(l, { ...aba, id: novoId() }))
    }
  },

  abrirDialogo: (dialogo) => set({ dialogo })
}))

/** O estado agora, para usar fora do desenho da tela: cliques, atalhos, avisos. */
export const app = (): EstadoDoApp => useApp.getState()

/** Mostra o erro na língua do usuário. Serve direto em `.catch(mostrarErro)`. */
export function mostrarErro(erro: unknown): void {
  const { codigo, detalhe } =
    erro instanceof ErroDoApp ? erro : { codigo: 'falha', detalhe: String((erro as Error).message) }
  const chave = textos.exists(`erro.${codigo}`) ? `erro.${codigo}` : 'erro.falha'
  toast.error(t(chave, { detalhe: detalhe || codigo }))
}

export const useLayoutAtivo = (): Layout | undefined =>
  useApp((e) => (e.ativa ? e.layouts[e.ativa] : undefined))

export function abaComFoco(): Aba | undefined {
  const { ativa, layouts } = app()
  const layout = ativa ? layouts[ativa] : undefined
  return layout && abaVisivel(grupoComFoco(layout))
}

export async function iniciarEstado(): Promise<void> {
  const { layouts, tarefaAtiva, ...inicio } = await pedir('app:inicio')
  mudarIdioma(inicio.idioma)
  const lidos = Object.entries(layouts)
    .filter(([, guardado]) => guardado)
    .map(([id, guardado]) => [id, lerLayout(guardado)] as const)
  useApp.setState({ ...inicio, layouts: Object.fromEntries(lidos) })
  const existe = inicio.tarefas.some((x) => x.id === tarefaAtiva)
  app().ativar(existe ? tarefaAtiva : (inicio.tarefas[0]?.id ?? null))
}

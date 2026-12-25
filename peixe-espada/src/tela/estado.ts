import { toast } from 'sonner'
import { create } from 'zustand'
import { acharAgente, type Situacao } from '../comum/agentes'
import type { EstadoDoGit } from '../comum/mudancas'
import {
  ErroDoApp,
  esquemaConfig,
  type Config,
  type Inicio,
  type Checagem,
  type Lista,
  type PR
} from '../comum/contrato'
import {
  abrirAba,
  abaVisivel,
  ativarAba,
  dividir,
  fecharAba,
  firme,
  grupoComFoco,
  grupoDaAba,
  layoutVazio,
  lerLayout,
  novoId,
  todasAsAbas,
  trocarAba,
  type Aba,
  type Borda,
  type Layout
} from '../comum/layout'
import {
  chave,
  documentosAbertos,
  esquecerDocumento,
  pedirLinha,
  proximaAbertura
} from './lib/documentos'
import { relerGit } from './lib/git'
import { lerPR } from './lib/pr'
import { mandar, pedir } from './lib/sistema'
import { comecos, esquecerTerminal } from './lib/terminais'
import { mudarIdioma, t, textos } from './lib/textos'

export type Dialogo =
  | { tipo: 'nova-tarefa'; projetoId?: string; nome?: string; pedido?: string }
  | { tipo: 'renomear-tarefa'; id: string }
  | { tipo: 'apagar-tarefa'; id: string }
  | { tipo: 'clonar' }
  | { tipo: 'configuracoes' }
  | { tipo: 'projeto'; id: string }
  | { tipo: 'paleta'; modo: 'arquivos' | 'tudo' }
  | { tipo: 'fechar-sujo'; abaId: string; qual: string }

export interface EstadoDoDocumento {
  /** Tem edição que não foi salva. */
  sujo: boolean
  /** O arquivo mudou no disco enquanto havia edição pendente. */
  conflito: boolean
}

export interface GitNaTela {
  estado: EstadoDoGit
  /** Classe de cor de cada caminho mudado, para o explorador. */
  cores: Record<string, string>
}

/** O bastante sobre o PR para o cartão da tarefa. */
export interface PRNaTela {
  numero: number
  estado: PR['estado']
  situacao: Checagem['situacao'] | null
}

export interface AbrirNaTela {
  grupoId?: string
  borda?: Borda
  /** Texto digitado assim que o shell abrir. */
  inicial?: string
  /** Texto que fica escrito no shell, esperando o usuário conferir e apertar Enter. */
  sugerido?: string
  agente?: string
  pedido?: string
  sessao?: string
}

interface EstadoDoApp extends Omit<Inicio, 'layouts' | 'tarefaAtiva' | 'vivos'> {
  ativa: string | null
  layouts: Record<string, Layout>
  shells: Record<string, string>
  dialogo: Dialogo | null
  instalados: string[]
  /** Terminais que chamaram e ainda não foram vistos. */
  naoLidos: Record<string, true>
  documentos: Record<string, EstadoDoDocumento>
  git: Record<string, GitNaTela>
  marcarDocumento(qual: string, mudanca: Partial<EstadoDoDocumento> | null): void
  abrirArquivo(
    caminho: string,
    opcoes?: { previa?: boolean; linha?: number; coluna?: number }
  ): void
  abrirMudanca(
    caminho: string,
    contra: 'indice' | 'ultimo' | 'base',
    opcoes?: { previa?: boolean; antigo?: string | undefined }
  ): void
  /** Mensagens de commit em andamento, por tarefa. */
  mensagens: Record<string, string>
  definirMensagem(tarefaId: string, texto: string): void
  definirGit(tarefaId: string, git: GitNaTela): void
  aoRenomear(tarefaId: string, de: string, para: string): void
  definirSituacao(id: string, situacao: Situacao | null): void
  marcarNaoLido(id: string, naoLido: boolean): void
  definirShell(id: string, shell: string): void
  mudarConfig(mudanca: Partial<Config>): Promise<void>
  lerInstalados(): Promise<void>
  receberLista(lista: Lista): void
  ativar(tarefaId: string | null): void
  ativarNova(tarefaId: string, agente?: string, pedido?: string): void
  mudarLayout(mudar: (layout: Layout) => Layout, tarefaId?: string): void
  abrirTerminal(onde?: AbrirNaTela): void
  abrirRevisao(): void
  definirPR(tarefaId: string, pr: PRNaTela | null): void
  prs: Record<string, PRNaTela>
  abrirNavegador(endereco?: string, grupoId?: string): void
  abrirChat(onde?: { grupoId?: string; sessao?: string }): void
  dormir(tarefaId: string): Promise<void>
  acordar(tarefaId: string): Promise<void>
  fecharAba(abaId: string, semPerguntar?: boolean): void
  reabrirAba(): void
  abrirDialogo(dialogo: Dialogo | null): void
}

const fechadas = new Map<string, Aba[]>()
const aGravar = new Map<string, number>()

function gravarJa(tarefaId: string): void {
  clearTimeout(aGravar.get(tarefaId))
  aGravar.delete(tarefaId)
  const layout = app().layouts[tarefaId]
  if (layout) {
    mandar('layout:gravar', { tarefaId, layout })
  }
}

/** Só arrastar uma divisão muda o layout a cada quadro; o resto grava na hora. */
function gravarLayout(tarefaId: string, antes: Layout, depois: Layout): void {
  const abas = (l: Layout) => JSON.stringify(todasAsAbas(l))
  if (abas(antes) !== abas(depois)) {
    gravarJa(tarefaId)
  } else {
    clearTimeout(aGravar.get(tarefaId))
    aGravar.set(
      tarefaId,
      window.setTimeout(() => gravarJa(tarefaId), 250)
    )
  }
}
window.addEventListener('beforeunload', () => [...aGravar.keys()].forEach(gravarJa))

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
  situacoes: {},
  instalados: [],
  naoLidos: {},
  documentos: {},
  git: {},
  mensagens: {},
  prs: {},

  definirShell: (id, shell) => set((e) => ({ shells: { ...e.shells, [id]: shell } })),

  marcarDocumento: (qual, mudanca) =>
    set((e) => {
      const { [qual]: antes, ...outros } = e.documentos
      return {
        documentos: mudanca
          ? { ...outros, [qual]: { sujo: false, conflito: false, ...antes, ...mudanca } }
          : outros
      }
    }),

  abrirArquivo(caminho, { previa = false, linha, coluna } = {}) {
    const tarefaId = get().ativa
    if (!tarefaId) {
      return
    }
    proximaAbertura.comFoco = !previa
    if (linha) {
      pedirLinha(chave(tarefaId, caminho), linha, coluna)
    }
    get().mudarLayout((l) => {
      const existente = todasAsAbas(l).find((a) => a.tipo === 'arquivo' && a.caminho === caminho)
      return existente
        ? ativarAba(previa ? l : trocarAba(l, existente.id, firme), existente.id)
        : abrirAba(l, { tipo: 'arquivo', id: novoId(), caminho, previa })
    })
  },

  abrirMudanca(caminho, contra, { previa = false, antigo } = {}) {
    get().mudarLayout((l) => {
      const existente = todasAsAbas(l).find(
        (a) => a.tipo === 'mudanca' && a.caminho === caminho && a.contra === contra
      )
      return existente
        ? ativarAba(previa ? l : trocarAba(l, existente.id, firme), existente.id)
        : abrirAba(l, {
            tipo: 'mudanca',
            id: novoId(),
            caminho,
            contra,
            previa,
            ...(antigo ? { antigo } : {})
          })
    })
  },

  definirMensagem: (tarefaId, texto) =>
    set((e) => ({ mensagens: { ...e.mensagens, [tarefaId]: texto } })),
  definirGit: (tarefaId, git) => set((e) => ({ git: { ...e.git, [tarefaId]: git } })),

  aoRenomear(tarefaId, de, para) {
    const novo = (caminho: string) =>
      caminho === de || caminho.startsWith(`${de}/`) ? para + caminho.slice(de.length) : caminho
    for (const documento of documentosAbertos(tarefaId)) {
      const { caminho, modelo, versao } = documento
      if (novo(caminho) !== caminho) {
        const qual = chave(tarefaId, caminho)
        if (get().documentos[qual]?.sujo) {
          const rascunho = { texto: modelo.getValue(), versao }
          mandar('rascunho:gravar', { tarefaId, caminho: novo(caminho), rascunho })
        }
        esquecerDocumento(qual)
      }
    }
    const layout = get().layouts[tarefaId]
    for (const aba of layout ? todasAsAbas(layout) : []) {
      if (aba.tipo === 'arquivo' && novo(aba.caminho) !== aba.caminho) {
        const caminho = novo(aba.caminho)
        get().mudarLayout((l) => trocarAba(l, aba.id, () => ({ ...aba, caminho })), tarefaId)
      }
    }
  },

  definirSituacao: (id, situacao) =>
    set((e) => {
      const { [id]: _, ...outras } = e.situacoes
      return { situacoes: situacao ? { ...outras, [id]: situacao } : outras }
    }),

  marcarNaoLido(id, naoLido) {
    if (!!get().naoLidos[id] !== naoLido) {
      set((e) => {
        const { [id]: _, ...outros } = e.naoLidos
        return { naoLidos: naoLido ? { ...outros, [id]: true } : outros }
      })
    }
  },

  async mudarConfig(mudanca) {
    set((e) => ({ config: { ...e.config, ...mudanca } }))
    const { config, idioma } = await pedir('config:gravar', mudanca)
    mudarIdioma(idioma)
    set({ config, idioma })
  },

  async lerInstalados() {
    set({ instalados: await pedir('agente:instalados') })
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
    mandar('tarefa:ativar', { id: tarefaId })
    relerGit(tarefaId, 0)
    void lerPR(tarefaId)
    if (!get().layouts[tarefaId]) {
      // Primeira visita: já começa com um terminal, pronto para usar.
      set((e) => ({ layouts: { ...e.layouts, [tarefaId]: layoutVazio() } }))
      get().abrirTerminal()
    }
  },

  /** Tarefa recém-criada: o primeiro terminal roda a preparação do projeto. */
  ativarNova(tarefaId, agente, pedido) {
    const { projetoId } = get().tarefas.find((x) => x.id === tarefaId)!
    const preparar = get()
      .projetos.find((p) => p.id === projetoId)!
      .preparar.trim()
    set((e) => ({ ativa: tarefaId, layouts: { ...e.layouts, [tarefaId]: layoutVazio() } }))
    if (preparar || !agente) {
      get().abrirTerminal({ inicial: preparar.replaceAll(/\r?\n/g, '\r') })
    }
    if (agente) {
      get().abrirTerminal({ agente, ...(pedido ? { pedido } : {}) })
    }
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
      gravarLayout(tarefaId, antes, depois)
    }
  },

  abrirTerminal({ grupoId, borda, inicial, sugerido, agente, pedido, sessao } = {}) {
    const aba: Aba = {
      tipo: 'terminal',
      id: novoId(),
      ...(agente ? { agente } : {}),
      ...(sessao ? { sessao } : {})
    }
    comecos.set(aba.id, { inicial, sugerido, pedido })
    get().mudarLayout((l) =>
      borda
        ? dividir(l, grupoId ?? grupoComFoco(l).id, borda, aba)
        : abrirAba(l, aba, { ...(grupoId ? { grupoId } : {}) })
    )
  },

  abrirRevisao() {
    get().mudarLayout((l) => {
      const existente = todasAsAbas(l).find((a) => a.tipo === 'revisao')
      return existente ? ativarAba(l, existente.id) : abrirAba(l, { tipo: 'revisao', id: novoId() })
    })
  },

  definirPR: (tarefaId, pr) =>
    set((e) => {
      const { [tarefaId]: _, ...outros } = e.prs
      return { prs: pr ? { ...outros, [tarefaId]: pr } : outros }
    }),

  abrirNavegador(endereco = 'about:blank', grupoId) {
    get().mudarLayout((l) =>
      abrirAba(l, { tipo: 'navegador', id: novoId(), endereco }, grupoId ? { grupoId } : {})
    )
  },

  abrirChat({ grupoId, sessao } = {}) {
    const aba: Aba = { tipo: 'chat', id: novoId(), ...(sessao ? { sessao } : {}) }
    get().mudarLayout((l) => abrirAba(l, aba, grupoId ? { grupoId } : {}))
  },

  fecharAba(abaId, semPerguntar = false) {
    for (const [tarefaId, layout] of Object.entries(get().layouts)) {
      const aba = grupoDaAba(layout, abaId)?.abas.find((a) => a.id === abaId)
      if (aba) {
        if (aba.tipo === 'arquivo' || aba.tipo === 'mudanca') {
          const qual = chave(tarefaId, aba.caminho)
          const outra = todasAsAbas(layout).some(
            (a) =>
              a.id !== abaId && a.tipo !== 'terminal' && 'caminho' in a && a.caminho === aba.caminho
          )
          if (!outra && !semPerguntar && get().documentos[qual]?.sujo) {
            set({ dialogo: { tipo: 'fechar-sujo', abaId, qual } })
            return
          }
          if (!outra) {
            esquecerDocumento(qual)
          }
        }
        if (aba.tipo === 'terminal') {
          mandar('terminal:encerrar', { id: abaId })
          esquecerTerminal(abaId)
        } else {
          if (aba.tipo === 'chat') {
            mandar('chat:encerrar', { id: abaId })
          }
          fechadas.set(tarefaId, [...(fechadas.get(tarefaId) ?? []), aba].slice(-20))
        }
        get().mudarLayout((l) => fecharAba(l, abaId), tarefaId)
      }
    }
  },

  async dormir(tarefaId) {
    try {
      get().receberLista(await pedir('tarefa:dormir', { id: tarefaId }))
      todasAsAbas(get().layouts[tarefaId] ?? layoutVazio()).forEach((a) => esquecerTerminal(a.id))
    } catch (erro) {
      mostrarErro(erro)
    }
  },

  async acordar(tarefaId) {
    get().receberLista(await pedir('tarefa:acordar', { id: tarefaId }))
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

/** Nome de um agente da nossa lista ou cadastrado pelo usuário. */
export const nomeDoAgente = (id: string): string =>
  (acharAgente(id) ?? app().config.agentesProprios.find((a) => a.id === id))?.nome ?? id

export function textoDoErro(erro: unknown): string {
  const { codigo, detalhe } =
    erro instanceof ErroDoApp ? erro : { codigo: 'falha', detalhe: String((erro as Error).message) }
  const frase = textos.exists(`erro.${codigo}`) ? `erro.${codigo}` : 'erro.falha'
  return t(frase, { detalhe: detalhe || codigo })
}

/** Mostra o erro na língua do usuário. Serve direto em `.catch(mostrarErro)`. */
export const mostrarErro = (erro: unknown): void => void toast.error(textoDoErro(erro))

export const useLayoutAtivo = (): Layout | undefined =>
  useApp((e) => (e.ativa ? e.layouts[e.ativa] : undefined))

export function abaComFoco(): Aba | undefined {
  const { ativa, layouts } = app()
  const layout = ativa ? layouts[ativa] : undefined
  return layout && abaVisivel(grupoComFoco(layout))
}

export async function iniciarEstado(): Promise<void> {
  const { layouts, tarefaAtiva, vivos, ...inicio } = await pedir('app:inicio')
  mudarIdioma(inicio.idioma)
  const lidos = Object.entries(layouts)
    .filter(([, guardado]) => guardado)
    .map(([id, guardado]) => {
      const layout = lerLayout(guardado)
      const conhecidas = new Set(todasAsAbas(layout).map((a) => a.id))
      // Terminal vivo sem aba (o app caiu antes de gravar): volta a aparecer, em vez de ficar oculto.
      const perdidos = vivos.filter((v) => v.dono === id && !conhecidas.has(v.id))
      const completo = perdidos.reduce((l, v) => {
        const agente = inicio.situacoes[v.id]?.agente
        return abrirAba(l, { tipo: 'terminal', id: v.id, ...(agente ? { agente } : {}) })
      }, layout)
      return [id, completo] as const
    })
  void app().lerInstalados()
  useApp.setState({ ...inicio, layouts: Object.fromEntries(lidos) })
  const existe = inicio.tarefas.some((x) => x.id === tarefaAtiva)
  app().ativar(existe ? tarefaAtiva : (inicio.tarefas[0]?.id ?? null))
}

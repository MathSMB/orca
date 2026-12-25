import { z } from 'zod'
import type { Situacao } from './agentes'
import { modos, type Conversa as ConversaAberta, type MudancaNoChat } from './chat'
import type { ArquivoDoRemendo } from './remendo'
import type { Commit, EstadoDoGit, Mudanca } from './mudancas'

/** Tudo o que a tela pode pedir ao sistema. O que não está aqui não existe. */

const id = z.string().regex(/^[\w-]{1,64}$/)
const colunas = z.number().int().min(2).max(1000)
/** Sempre relativo à pasta da tarefa. */
const caminho = z.string().max(4096)
const repoDoGitHub = z.string().regex(/^[\w.-]+\/[\w.-]+$/)
const caminhos = z.array(caminho.min(1)).min(1).max(20_000)
const linhas = z.number().int().min(1).max(1000)

export const esquemaConfig = z.object({
  idioma: z.enum(['sistema', 'pt-BR', 'en']).default('sistema'),
  tema: z.enum(['sistema', 'claro', 'escuro']).default('sistema'),
  fonteTerminal: z.number().int().min(8).max(32).default(13),
  esquerdaAberta: z.boolean().default(true),
  esquerdaLargura: z.number().int().min(180).max(480).default(256),
  /** Notificações do sistema quando um agente termina ou precisa do usuário. */
  avisos: z.boolean().default(true),
  agentePreferido: z.string().max(40).default('claude'),
  /** Só os atalhos que o usuário trocou. */
  atalhos: z.record(z.string().max(40), z.string().max(40)).default({}),
  agentesProprios: z
    .array(
      z.object({
        id: z.string().regex(/^proprio-[\w-]+$/),
        nome: z.string().min(1).max(40),
        comando: z.string().min(1).max(300)
      })
    )
    .max(20)
    .default([]),
  direitaAberta: z.boolean().default(false),
  direitaLargura: z.number().int().min(220).max(640).default(300),
  direitaAba: z.enum(['arquivos', 'busca', 'git', 'github']).default('arquivos')
})
export type Config = z.infer<typeof esquemaConfig>

/**
 * Só o que mudou, sem completar o resto: `partial()` manteria os valores padrão, e trocar o tema
 * apagaria os atalhos do usuário.
 */
export const esquemaMudancaDeConfig = z.strictObject(
  Object.fromEntries(
    Object.entries(esquemaConfig.shape).map(([nome, campo]) => [nome, campo.unwrap().optional()])
  )
) as unknown as z.ZodType<Partial<Config>, Partial<Config>>

export const esquemaBusca = z.strictObject({
  texto: z.string().min(1).max(2000),
  regex: z.boolean(),
  maiusculas: z.boolean(),
  palavra: z.boolean(),
  /** Filtro de arquivos, como "*.ts" ou "!dist". */
  em: z.string().max(300).optional()
})
export type Busca = z.infer<typeof esquemaBusca>

export interface Achado {
  caminho: string
  linha: number
  coluna: number
  texto: string
  /** Onde o texto buscado aparece: início e fim. */
  trechos: [number, number][]
}

export interface Entrada {
  nome: string
  pasta: boolean
}

export interface Rascunho {
  texto: string
  versao: string | null
}

export type Comparacao =
  | { tipo: 'binario' }
  | {
      tipo: 'texto'
      antes: string
      /** `null` quando o arquivo foi apagado. */
      depois: string | null
      /** O lado direito é o arquivo do disco, então pode ser editado. */
      noDisco: boolean
    }

/** Um elemento que o usuário escolheu numa página. */
export interface Apontado {
  endereco: string
  seletor: string
  html: string
  texto: string
  /** Componentes do React que o desenharam, quando a página conta. */
  componentes: string
  imagem: string | null
}

export interface Checagem {
  nome: string
  situacao: 'passou' | 'falhou' | 'rodando' | 'pulou'
  endereco: string | null
  trabalho: number | null
}

export interface ComentarioDoPR {
  id: number
  autor: string
  texto: string
  caminho?: string
  linha?: number | null
}

export interface PR {
  /** "dono/projeto" em que o PR está; num fork, pode ser o projeto original. */
  onde: string
  numero: number
  titulo: string
  endereco: string
  estado: 'aberto' | 'rascunho' | 'fechado' | 'unido'
  /** `null` enquanto o GitHub ainda calcula. */
  podeUnir: boolean | null
  base: string
  checagens: Checagem[]
  comentarios: ComentarioDoPR[]
}

export interface IssueDoGitHub {
  numero: number
  titulo: string
  texto: string
  endereco: string
}

export type Lido =
  | { tipo: 'texto'; texto: string; versao: string; somenteLeitura: boolean }
  | { tipo: 'imagem'; endereco: string; tamanho: number }
  | { tipo: 'outro'; tamanho: number }

export const pedidos = {
  'app:inicio': z.undefined(),
  'config:gravar': esquemaMudancaDeConfig,
  'layout:gravar': z.strictObject({ tarefaId: id, layout: z.unknown() }),
  'tarefa:ativar': z.strictObject({ id }),
  'projeto:escolher': z.undefined(),
  'projeto:adicionar': z.strictObject({ caminho: z.string().min(1).max(4096) }),
  'projeto:clonar': z.strictObject({ endereco: z.string().min(1).max(2048) }),
  'projeto:mudar': z.strictObject({
    id,
    nome: z.string().trim().min(1).max(80).optional(),
    preparar: z.string().max(4000).optional()
  }),
  'projeto:remover': z.strictObject({ id }),
  'projeto:ramos': z.strictObject({ id }),
  'tarefa:criar': z.strictObject({
    projetoId: id,
    nome: z.string().trim().min(1).max(80),
    base: z.string().max(250).optional()
  }),
  'tarefa:mudar': z.strictObject({
    id,
    nome: z.string().trim().min(1).max(80).optional(),
    fixada: z.boolean().optional()
  }),
  'tarefa:risco': z.strictObject({ id }),
  'tarefa:apagar': z.strictObject({ id }),
  'pasta:mostrar': z.strictObject({ tarefaId: id }),
  'terminal:abrir': z.strictObject({
    id,
    tarefaId: id,
    colunas,
    linhas,
    agente: z.string().max(40).optional(),
    pedido: z.string().max(100_000).optional(),
    sessao: z.string().max(64).optional()
  }),
  'tarefa:dormir': z.strictObject({ id }),
  'tarefa:acordar': z.strictObject({ id }),
  'recursos:ler': z.undefined(),
  'terminais:encerrar': z.undefined(),
  'registro:mostrar': z.undefined(),
  'agente:instalados': z.undefined(),
  'agente:conversas': z.strictObject({ tarefaId: id }),
  avisar: z.strictObject({
    titulo: z.string().max(200),
    texto: z.string().max(400),
    terminalId: id
  }),
  'terminal:escrever': z.strictObject({ id, texto: z.string().max(5_000_000) }),
  'terminal:tamanho': z.strictObject({ id, colunas, linhas }),
  'terminal:recebi': z.strictObject({ id, quantos: z.number().int().positive() }),
  'terminal:guardar': z.strictObject({ id }),
  'terminal:encerrar': z.strictObject({ id }),
  'arquivo:listar': z.strictObject({ tarefaId: id, pasta: caminho }),
  'arquivo:ler': z.strictObject({ tarefaId: id, caminho }),
  'arquivo:gravar': z.strictObject({
    tarefaId: id,
    caminho,
    texto: z.string(),
    versao: z.string().max(64).nullable()
  }),
  'arquivo:criar': z.strictObject({ tarefaId: id, caminho, pasta: z.boolean() }),
  'arquivo:renomear': z.strictObject({ tarefaId: id, de: caminho, para: caminho }),
  'arquivo:apagar': z.strictObject({ tarefaId: id, caminho }),
  'arquivo:mostrar': z.strictObject({ tarefaId: id, caminho }),
  'arquivo:todos': z.strictObject({ tarefaId: id }),
  'arquivo:achar': z.strictObject({
    tarefaId: id,
    caminhos: z.array(z.string().max(1024)).max(50)
  }),
  'arquivo:observar': z.strictObject({ tarefaId: id, pastas: z.array(caminho).max(500) }),
  'rascunho:gravar': z.strictObject({
    tarefaId: id,
    caminho,
    rascunho: z
      .strictObject({ texto: z.string(), versao: z.string().max(64).nullable() })
      .nullable()
  }),
  'busca:texto': z.strictObject({ tarefaId: id, busca: esquemaBusca }),
  'git:estado': z.strictObject({ tarefaId: id }),
  'git:base': z.strictObject({ tarefaId: id }),
  'git:revisao': z.strictObject({ tarefaId: id }),
  'git:comparar': z.strictObject({
    tarefaId: id,
    caminho,
    antigo: caminho.optional(),
    contra: z.enum(['indice', 'ultimo', 'base'])
  }),
  'git:preparar': z.strictObject({ tarefaId: id, caminhos }),
  'git:despreparar': z.strictObject({ tarefaId: id, caminhos }),
  'git:descartar': z.strictObject({ tarefaId: id, caminhos }),
  'git:commitar': z.strictObject({ tarefaId: id, mensagem: z.string().trim().min(1).max(20_000) }),
  'git:escrever-mensagem': z.strictObject({ tarefaId: id }),
  'git:enviar': z.strictObject({ tarefaId: id }),
  'git:puxar': z.strictObject({ tarefaId: id }),
  'git:resolver': z.strictObject({
    tarefaId: id,
    caminho,
    lado: z.enum(['meu', 'deles', 'editado'])
  }),
  'git:abortar': z.strictObject({ tarefaId: id }),
  'git:historico': z.strictObject({ tarefaId: id, pular: z.number().int().min(0) }),
  'git:commit': z.strictObject({ tarefaId: id, hash: z.string().regex(/^[0-9a-f]{7,64}$/) }),
  'github:pr': z.strictObject({ tarefaId: id }),
  'github:criar': z.strictObject({
    tarefaId: id,
    titulo: z.string().trim().min(1).max(250),
    texto: z.string().max(60_000),
    base: z.string().trim().min(1).max(250),
    rascunho: z.boolean()
  }),
  'github:unir': z.strictObject({
    onde: repoDoGitHub,
    numero: z.number().int().positive(),
    modo: z.enum(['squash', 'merge', 'rebase'])
  }),
  'github:registro': z.strictObject({ onde: repoDoGitHub, trabalho: z.number().int().positive() }),
  'github:issues': z.strictObject({ tarefaId: id }),
  'chat:abrir': z.strictObject({
    id,
    tarefaId: id,
    sessao: z.string().max(64).optional(),
    modelo: z.string().max(80).optional(),
    modo: z.enum(modos).optional()
  }),
  'chat:enviar': z.strictObject({ id, texto: z.string().trim().min(1).max(500_000) }),
  'chat:responder': z.strictObject({
    id,
    pedidoId: z.string().max(100),
    permitir: z.boolean(),
    sempre: z.boolean().optional(),
    respostas: z.record(z.string(), z.string()).optional(),
    motivo: z.string().max(10_000).optional()
  }),
  'chat:interromper': z.strictObject({ id }),
  'chat:modo': z.strictObject({ id, modo: z.enum(modos) }),
  'chat:modelo': z.strictObject({ id, modelo: z.string().regex(/^[\w.[\]-]{1,80}$/) }),
  'chat:encerrar': z.strictObject({ id }),
  'navegador:apontar': z.strictObject({ webContentsId: z.number().int().positive() }),
  'navegador:parar-de-apontar': z.strictObject({ webContentsId: z.number().int().positive() }),
  'navegador:ferramentas': z.strictObject({ webContentsId: z.number().int().positive() }),
  'link:abrir': z.strictObject({ endereco: z.string().max(4096) }),
  'area:ler': z.undefined(),
  'area:gravar': z.strictObject({ texto: z.string() })
}

export interface Projeto {
  id: string
  nome: string
  caminho: string
  git: boolean
  /** Comandos que rodam no primeiro terminal de cada tarefa nova. */
  preparar: string
}

export interface Tarefa {
  id: string
  projetoId: string
  nome: string
  ramo: string | null
  base: string | null
  caminho: string
  /** A própria pasta do projeto, e não uma cópia de trabalho. */
  principal: boolean
  fixada: boolean
  criadaEm: number
  existe: boolean
  /** Sem nenhum programa rodando; as abas ficam guardadas até acordar. */
  dormindo: boolean
}

export interface Recurso {
  tarefaId: string
  memoria: number
  processos: number
}

export interface Lista {
  projetos: Projeto[]
  tarefas: Tarefa[]
}

export interface RiscoDeApagar {
  /** Arquivos que não estão em nenhum commit: estes se perdem. */
  semCommit: number
  /** Commits que só existem nesta branch; ela fica guardada no projeto. */
  commitsProprios: number
}

export interface Inicio extends Lista {
  tarefaAtiva: string | null
  layouts: Record<string, unknown>
  situacoes: Record<string, Situacao>
  /** Terminais que continuaram rodando enquanto o app esteve fechado. */
  vivos: { id: string; dono: string | null }[]
  config: Config
  idioma: 'pt-BR' | 'en'
  plataforma: string
  /** Número da compilação do Windows; o terminal se ajusta a ele. Zero nos outros sistemas. */
  windows: number
  versao: string
}

/** Uma conversa antiga do Claude Code nesta pasta. */
export interface Conversa {
  id: string
  titulo: string
  quando: number
}

export interface TerminalAberto {
  shell: string
  /** O que já estava na tela, quando o terminal já existia. */
  tela: string
  /** A tela de uma sessão que já acabou. */
  antes?: string
}

export interface Respostas {
  'app:inicio': Inicio
  'config:gravar': { config: Config; idioma: 'pt-BR' | 'en' }
  'layout:gravar': void
  'tarefa:ativar': void
  'projeto:escolher': string | null
  'projeto:adicionar': Lista & { tarefaId: string }
  'projeto:clonar': (Lista & { tarefaId: string }) | null
  'projeto:mudar': Lista
  'projeto:remover': Lista
  'projeto:ramos': { atual: string | null; todos: string[] }
  'tarefa:criar': Lista & { tarefaId: string }
  'tarefa:mudar': Lista
  'tarefa:risco': RiscoDeApagar
  'tarefa:apagar': Lista
  'pasta:mostrar': void
  'terminal:abrir': TerminalAberto
  'tarefa:dormir': Lista
  'tarefa:acordar': Lista
  'recursos:ler': { tarefas: Recurso[]; app: number }
  'terminais:encerrar': void
  'registro:mostrar': void
  'agente:instalados': string[]
  'agente:conversas': Conversa[]
  avisar: void
  'terminal:escrever': void
  'terminal:tamanho': void
  'terminal:recebi': void
  'terminal:guardar': void
  'terminal:encerrar': void
  'arquivo:listar': Entrada[]
  'arquivo:ler': Lido & { rascunho?: Rascunho }
  'arquivo:gravar': string
  'arquivo:criar': void
  'arquivo:renomear': void
  'arquivo:apagar': void
  'arquivo:mostrar': void
  'arquivo:todos': string[]
  /** Para cada texto visto no terminal, o caminho do arquivo dentro da tarefa, se existir. */
  'arquivo:achar': (string | null)[]
  'arquivo:observar': void
  'rascunho:gravar': void
  'busca:texto': { achados: Achado[]; mais: boolean }
  'git:estado': EstadoDoGit
  /** Tudo o que a tarefa mudou desde que se separou da branch original. */
  'git:base': Mudanca[]
  'git:revisao': ArquivoDoRemendo[]
  'git:comparar': Comparacao
  'git:preparar': void
  'git:despreparar': void
  'git:descartar': void
  'git:commitar': void
  'git:escrever-mensagem': string
  'git:enviar': void
  'git:puxar': void
  'git:resolver': void
  'git:abortar': void
  'git:historico': Commit[]
  'git:commit': Mudanca[]
  'github:pr': PR | null
  'github:criar': void
  'github:unir': void
  'github:registro': string
  'github:issues': IssueDoGitHub[]
  'chat:abrir': ConversaAberta
  'chat:enviar': void
  'chat:responder': void
  'chat:interromper': void
  'chat:modo': void
  'chat:modelo': void
  'chat:encerrar': void
  'navegador:apontar': Apontado | null
  'navegador:parar-de-apontar': void
  'navegador:ferramentas': void
  'link:abrir': boolean
  'area:ler': string
  'area:gravar': void
}

/** O que o sistema conta à tela sem ela pedir. */
export interface Avisos {
  'terminal:dados': { id: string; texto: string }
  'terminal:fim': { id: string; codigo: number }
  'terminal:servidor': { id: string; endereco: string }
  'agente:situacao': { id: string; situacao: Situacao | null }
  'terminal:mostrar': { id: string }
  'terminais:cairam': null
  'navegador:abrir': { endereco: string }
  'navegador:tecla': {
    key: string
    code: string
    control: boolean
    meta: boolean
    shift: boolean
    alt: boolean
  }
  'chat:mudou': { id: string; mudancas: MudancaNoChat[] }
  'arquivo:mudou': { tarefaId: string; pasta: string }
}

export type Pedido = keyof typeof pedidos
export type DadosDo<P extends Pedido> = z.input<(typeof pedidos)[P]>

/** Erros viajam como dado: o Electron embrulha exceções num texto que não serve ao usuário. */
export type Envelope<T> = { ok: true; valor: T } | { ok: false; codigo: string; detalhe: string }

export class ErroDoApp extends Error {
  constructor(
    readonly codigo: string,
    readonly detalhe = ''
  ) {
    super(detalhe ? `${codigo}: ${detalhe}` : codigo)
  }
}

export interface Ponte {
  chamar(pedido: string, dados: unknown): Promise<Envelope<unknown>>
  ouvir(aviso: string, fazer: (dados: never) => void): () => void
  caminhoDoArquivo(arquivo: File): string
}

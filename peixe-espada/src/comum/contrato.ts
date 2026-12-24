import { z } from 'zod'

/** Tudo o que a tela pode pedir ao sistema. O que não está aqui não existe. */

const id = z.string().regex(/^[\w-]{1,64}$/)
const colunas = z.number().int().min(2).max(1000)
const linhas = z.number().int().min(1).max(1000)

export const esquemaConfig = z.object({
  idioma: z.enum(['sistema', 'pt-BR', 'en']).default('sistema'),
  tema: z.enum(['sistema', 'claro', 'escuro']).default('sistema'),
  fonteTerminal: z.number().int().min(8).max(32).default(13)
})
export type Config = z.infer<typeof esquemaConfig>

export const pedidos = {
  'app:inicio': z.undefined(),
  'config:gravar': esquemaConfig.partial(),
  'terminal:abrir': z.strictObject({ id, colunas, linhas }),
  'terminal:escrever': z.strictObject({ id, texto: z.string().max(5_000_000) }),
  'terminal:tamanho': z.strictObject({ id, colunas, linhas }),
  'terminal:recebi': z.strictObject({ id, quantos: z.number().int().positive() }),
  'terminal:encerrar': z.strictObject({ id }),
  'link:abrir': z.strictObject({ endereco: z.string().max(4096) }),
  'area:ler': z.undefined(),
  'area:gravar': z.strictObject({ texto: z.string() })
}

export interface Inicio {
  config: Config
  idioma: 'pt-BR' | 'en'
  plataforma: string
  /** Número da compilação do Windows; o terminal se ajusta a ele. Zero nos outros sistemas. */
  windows: number
  versao: string
}

export interface TerminalAberto {
  shell: string
  /** O que já estava na tela, quando o terminal já existia. */
  tela: string
}

export interface Respostas {
  'app:inicio': Inicio
  'config:gravar': { config: Config; idioma: 'pt-BR' | 'en' }
  'terminal:abrir': TerminalAberto
  'terminal:escrever': void
  'terminal:tamanho': void
  'terminal:recebi': void
  'terminal:encerrar': void
  'link:abrir': boolean
  'area:ler': string
  'area:gravar': void
}

/** O que o sistema conta à tela sem ela pedir. */
export interface Avisos {
  'terminal:dados': { id: string; texto: string }
  'terminal:fim': { id: string; codigo: number }
}

export const nomesDosAvisos = ['terminal:dados', 'terminal:fim'] as const satisfies (keyof Avisos)[]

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

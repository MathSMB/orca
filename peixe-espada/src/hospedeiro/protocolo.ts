import type { Socket } from 'node:net'
import type { Situacao } from '../comum/agentes'
import type { Conversa, Modo, MudancaNoChat } from '../comum/chat'
import type { TerminalAberto } from '../comum/contrato'
import type { AbrirChat, RespostaDePermissao } from './conversas'
import type { AbrirTerminal } from './terminais'

/** Aumente ao mudar as mensagens: um hospedeiro antigo pode estar vivo depois de atualizar o app. */
export const VERSAO_DO_PROTOCOLO = 3

/** O que o app pode pedir ao processo que guarda os terminais. */
export interface Servicos {
  entrar(dados: { senha: string; path: string }): { situacoes: Record<string, Situacao> }
  abrir(pedido: AbrirTerminal): TerminalAberto
  escrever(dados: { id: string; texto: string }): void
  tamanho(dados: { id: string; colunas: number; linhas: number }): void
  recebi(dados: { id: string; quantos: number }): void
  guardar(dados: { id: string }): void
  encerrar(dados: { id: string }): void
  encerrarDe(dados: { dono: string }): void
  encerrarTodos(dados: null): void
  fotografar(dados: { dono?: string }): Record<string, string>
  ocupados(dados: { dono?: string }): string[]
  processos(dados: null): { id: string; dono: string | null; pid: number }[]
  chatAbrir(pedido: AbrirChat): Conversa
  chatEnviar(dados: { id: string; texto: string }): void
  chatResponder(dados: { id: string } & RespostaDePermissao): void
  chatInterromper(dados: { id: string }): void
  chatModo(dados: { id: string; modo: Modo }): void
  chatModelo(dados: { id: string; modelo: string }): void
  chatEncerrar(dados: { id: string }): void
}

export interface Noticias {
  dados: { id: string; texto: string }
  fim: { id: string; codigo: number }
  servidor: { id: string; endereco: string }
  situacao: { id: string; situacao: Situacao | null }
  chat: { id: string; mudancas: MudancaNoChat[] }
}

export type Mensagem =
  | { n: number; servico: keyof Servicos; dados: unknown }
  | { n: number; valor?: unknown; erro?: { codigo: string; detalhe: string } }
  | { noticia: keyof Noticias; dados: unknown }

export interface Endereco {
  protocolo: number
  onde: string
  senha: string
  pid: number
}

const LIMITE = 64 * 1024 * 1024

/** Uma mensagem por linha, em JSON, que nunca contém quebra de linha solta. */
export function ligarMensagens(soquete: Socket, aoReceber: (m: Mensagem) => void) {
  let resto = ''
  soquete.setEncoding('utf8')
  soquete.setNoDelay(true)
  soquete.on('data', (parte: string) => {
    const linhas = (resto + parte).split('\n')
    resto = linhas.pop()!
    if (resto.length > LIMITE) {
      soquete.destroy()
      return
    }
    for (const linha of linhas) {
      try {
        aoReceber(JSON.parse(linha) as Mensagem)
      } catch {
        soquete.destroy()
        return
      }
    }
  })
  return (mensagem: Mensagem): void => {
    if (!soquete.destroyed) {
      soquete.write(`${JSON.stringify(mensagem)}\n`)
    }
  }
}

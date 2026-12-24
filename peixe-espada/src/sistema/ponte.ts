import { ipcMain, type WebContents } from 'electron'
import type { z } from 'zod'
import {
  ErroDoApp,
  pedidos,
  type Avisos,
  type Envelope,
  type Pedido,
  type Respostas
} from '../comum/contrato'
import { registrar } from './registro'

export type Atendentes = {
  [P in Pedido]: (dados: z.output<(typeof pedidos)[P]>) => Respostas[P] | Promise<Respostas[P]>
}

/** Confere nome e formato antes de atender. Separada do Electron para poder ser testada. */
export async function atender(
  atendentes: Atendentes,
  nome: unknown,
  dados: unknown
): Promise<Envelope<unknown>> {
  if (typeof nome !== 'string' || !Object.hasOwn(pedidos, nome)) {
    return { ok: false, codigo: 'pedido-desconhecido', detalhe: String(nome).slice(0, 80) }
  }
  const pedido = nome as Pedido
  const lido = pedidos[pedido].safeParse(dados)
  if (!lido.success) {
    return { ok: false, codigo: 'formato-invalido', detalhe: pedido }
  }
  try {
    const fazer = atendentes[pedido] as (d: unknown) => unknown
    return { ok: true, valor: await fazer(lido.data) }
  } catch (erro) {
    if (erro instanceof ErroDoApp) {
      return { ok: false, codigo: erro.codigo, detalhe: erro.detalhe }
    }
    registrar('erro', pedido, erro)
    return { ok: false, codigo: 'falha', detalhe: erro instanceof Error ? erro.message : '' }
  }
}

export function ligarPonte(tela: () => WebContents | undefined, atendentes: Atendentes): void {
  ipcMain.handle('pedido', (evento, nome: unknown, dados: unknown) => {
    // Só a página principal da nossa janela é atendida; nunca algo embutido nela.
    if (evento.sender !== tela() || evento.senderFrame !== evento.sender.mainFrame) {
      return { ok: false, codigo: 'origem-recusada', detalhe: '' }
    }
    return atender(atendentes, nome, dados)
  })
}

export function criarAvisar(tela: () => WebContents | undefined) {
  return <A extends keyof Avisos>(nome: A, dados: Avisos[A]): void => {
    const destino = tela()
    if (destino && !destino.isDestroyed()) {
      destino.send('aviso', nome, dados)
    }
  }
}
export type Avisar = ReturnType<typeof criarAvisar>

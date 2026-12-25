import {
  ErroDoApp,
  type Avisos,
  type DadosDo,
  type Pedido,
  type Ponte,
  type Respostas
} from '../../comum/contrato'

const ponte = (window as unknown as { ponte: Ponte }).ponte

type Argumentos<P extends Pedido> = undefined extends DadosDo<P> ? [] : [DadosDo<P>]

/** Pede algo ao sistema. Falha vira ErroDoApp, com um código que a tela sabe traduzir. */
export async function pedir<P extends Pedido>(
  pedido: P,
  ...[dados]: Argumentos<P>
): Promise<Respostas[P]> {
  const resposta = await ponte.chamar(pedido, dados)
  if (!resposta.ok) {
    throw new ErroDoApp(resposta.codigo, resposta.detalhe)
  }
  return resposta.valor as Respostas[P]
}

/** Para o que não tem resposta: se falhar, quem mostra o problema é o terminal, e não um erro solto. */
export function mandar<P extends Pedido>(pedido: P, ...dados: Argumentos<P>): void {
  pedir(pedido, ...dados).catch(() => {})
}

export function ouvir<A extends keyof Avisos>(aviso: A, fazer: (dados: Avisos[A]) => void) {
  return ponte.ouvir(aviso, fazer as (dados: never) => void)
}

export const caminhoDoArquivo = (arquivo: File) => ponte.caminhoDoArquivo(arquivo)

/** A próxima IA da ordem; nenhuma quando a lista acabou, para não ficar dando voltas. */
export function proximaIa<T extends string>(ordem: readonly T[], atual: T): T | undefined {
  const posicao = ordem.indexOf(atual)
  return posicao === -1 ? undefined : ordem[posicao + 1]
}

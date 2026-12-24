const RESERVADOS = /^(con|prn|aux|nul|com\d|lpt\d)$/

/** Nome que serve de pasta e de branch em qualquer sistema: "Botão Comprar" vira "botao-comprar". */
export function apelido(nome: string): string {
  const limpo = nome
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 40)
    .replace(/^-+|-+$/g, '')
  if (!limpo) {
    return 'tarefa'
  }
  return RESERVADOS.test(limpo) ? `${limpo}-1` : limpo
}

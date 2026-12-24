const PERMITIDOS = new Set(['http:', 'https:', 'mailto:'])

/** Qualquer programa pode imprimir um endereço na tela; só estes tipos saem do app. */
export function enderecoPermitido(texto: string): string | null {
  let endereco: URL
  try {
    endereco = new URL(texto)
  } catch {
    return null
  }
  // Usuário e senha no endereço servem para disfarçar o destino: https://banco.com@golpe.com
  if (!PERMITIDOS.has(endereco.protocol) || endereco.username || endereco.password) {
    return null
  }
  return endereco.href
}

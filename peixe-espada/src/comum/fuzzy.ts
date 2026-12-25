/**
 * Pontua um caminho para o "ir para arquivo". Zero: não combina. Letras seguidas, começo de
 * palavra e nome do arquivo valem mais que letras soltas no meio do caminho.
 */
export function pontuar(caminho: string, busca: string): number {
  if (!busca) {
    return 1
  }
  const alvo = caminho.toLowerCase()
  const inicioDoNome = caminho.lastIndexOf('/') + 1
  const direto = alvo.lastIndexOf(busca)
  if (direto >= inicioDoNome) {
    const exato = alvo.length - inicioDoNome === busca.length ? 500 : 0
    const noComeco = direto === inicioDoNome ? 200 : 0
    return 1000 + exato + noComeco - caminho.length / 10
  }
  let pontos = 0
  let seguidas = 0
  let de = alvo.length
  // De trás para a frente, para preferir as letras do nome às da pasta.
  for (let i = busca.length - 1; i >= 0; i--) {
    const achou = alvo.lastIndexOf(busca[i]!, de - 1)
    if (achou < 0) {
      return 0
    }
    seguidas = achou === de - 1 ? seguidas + 1 : 0
    const comeco = achou === 0 || /[^a-z0-9]/.test(alvo[achou - 1]!)
    pontos += 10 + seguidas * 8 + (comeco ? 12 : 0) + (achou >= inicioDoNome ? 10 : 0)
    de = achou
  }
  return Math.max(1, pontos - caminho.length / 10)
}

export function filtrar(caminhos: string[], digitado: string, quantos = 60): string[] {
  const busca = digitado.toLowerCase().replaceAll('\\', '/').replace(/\s+/g, '')
  const bons: { caminho: string; pontos: number }[] = []
  for (const caminho of caminhos) {
    const pontos = pontuar(caminho, busca)
    if (pontos > 0) {
      bons.push({ caminho, pontos })
    }
  }
  return bons
    .toSorted((a, b) => b.pontos - a.pontos)
    .slice(0, quantos)
    .map((x) => x.caminho)
}

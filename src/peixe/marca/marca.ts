export const NOME_DO_APP = 'Peixe-espada'
export const ID_DO_APP = 'io.github.mathsmb.peixe-espada'
/** O Electron tira daqui a pasta de dados, e o comando de terminal precisa achar a mesma. */
export const PASTA_DE_DADOS = 'peixe-espada'
/** As chaves são cifradas por app: dividir a pasta com o Orca estragaria as dele. */
export const PASTA_DAS_CHAVES = '.peixe-espada'
/** As versões publicadas são do Orca: atualizar trocaria o nosso app pelo dele. */
export const ATUALIZACAO_LIGADA: boolean = false
/** `orca://` continua com o Orca instalado. */
export const REGISTRA_LINKS_ORCA: boolean = false

// Serviços e aplicativo de celular que continuam sendo do Orca.
const NOME_DO_ORCA =
  /(?<!\b[Cc]onta (?:do )?)\b(?:Orca|ORCA)\b(?! (?:Relay|Cloud|Mobile|[Aa]ccount)\b)/g

export function comNossoNome(texto: string): string {
  return texto.replace(NOME_DO_ORCA, NOME_DO_APP)
}

function valorComNossoNome(valor: unknown): unknown {
  if (typeof valor === 'string') {
    return comNossoNome(valor)
  }
  if (Array.isArray(valor)) {
    return valor.map(valorComNossoNome)
  }
  return typeof valor === 'object' && valor !== null
    ? catalogoComNossoNome(Object.fromEntries(Object.entries(valor)))
    : valor
}

/** Troca só os textos do app, antes de entrar neles o nome de projetos e arquivos da pessoa. */
export function catalogoComNossoNome(catalogo: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(catalogo).map(([chave, valor]) => [chave, valorComNossoNome(valor)])
  )
}

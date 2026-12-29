// Os testes do Orca rodam com a marca dele; assim continuam valendo sem mudar nenhum.
export const NOME_DO_APP = 'Orca'
export const ID_DO_APP = 'com.stablyai.orca'
export const PASTA_DE_DADOS = 'orca'
export const PASTA_DAS_CHAVES = '.orca'
export const ATUALIZACAO_LIGADA: boolean = true
export const REGISTRA_LINKS_ORCA: boolean = true
export const comNossoNome = (texto: string): string => texto
export const catalogoComNossoNome = (catalogo: Record<string, unknown>): Record<string, unknown> =>
  catalogo

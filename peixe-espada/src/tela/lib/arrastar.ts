/** Tipos do que se arrasta dentro do app, para ninguém aceitar o que não entende. */
export const TIPO_ABA = 'application/x-peixe-aba'
export const TIPO_ARQUIVO = 'application/x-peixe-arquivo'

const entreAspas = (caminho: string) => (/[^\w./\\:~@+-]/.test(caminho) ? `"${caminho}"` : caminho)

/** O que soltar um arquivo sobre o terminal deve escrever nele. */
export function textoSolto(dados: DataTransfer, caminhoReal: (arquivo: File) => string): string {
  const daArvore = dados.getData(TIPO_ARQUIVO)
  const caminhos = daArvore ? [daArvore] : [...dados.files].map(caminhoReal)
  return caminhos.filter(Boolean).map(entreAspas).join(' ')
}

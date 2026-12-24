import { appendFileSync, mkdirSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'

let arquivo = ''

export function abrirRegistro(pasta: string): string {
  mkdirSync(pasta, { recursive: true })
  arquivo = join(pasta, 'registro.log')
  try {
    if (statSync(arquivo).size > 2_000_000) {
      renameSync(arquivo, join(pasta, 'registro.antigo.log'))
    }
  } catch {
    // Primeira vez: ainda não há arquivo.
  }
  return arquivo
}

/** Nunca passe aqui texto do terminal nem conteúdo de arquivo. */
export function registrar(nivel: 'info' | 'erro', onde: string, detalhe?: unknown): void {
  const texto = detalhe instanceof Error ? (detalhe.stack ?? detalhe.message) : (detalhe ?? '')
  const linha = `${new Date().toISOString()} ${nivel} ${onde} ${String(texto)}\n`
  if (!arquivo) {
    return
  }
  try {
    appendFileSync(arquivo, linha)
  } catch {
    // Disco cheio não pode derrubar o app.
  }
}

import { realpathSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { ErroDoApp } from '../comum/contrato'

const dentro = (raiz: string, alvo: string): boolean => {
  const r = relative(raiz, alvo)
  return r === '' || (!isAbsolute(r) && r !== '..' && !r.startsWith(`..${sep}`))
}

/** O caminho real da parte que já existe; o resto ainda será criado. */
function real(caminho: string): string {
  try {
    return realpathSync.native(caminho)
  } catch {
    const acima = dirname(caminho)
    return acima === caminho ? caminho : join(real(acima), caminho.slice(acima.length))
  }
}

/**
 * Transforma o caminho pedido pela tela em um caminho do disco, sempre dentro da tarefa. Um atalho
 * que aponte para fora também é recusado, e a pasta .git nunca é tocada por aqui.
 */
export function caminhoSeguro(raiz: string, pedido: string): string {
  const partes = pedido.split(/[\\/]/)
  const estranho =
    pedido.includes('\0') ||
    isAbsolute(pedido) ||
    /^([a-z]:|\\\\)/i.test(pedido) ||
    partes.includes('..') ||
    // No Windows, "git~1" e ".git " também chegam à pasta .git.
    partes.some((p) => /^(\.git|git~\d+)[ .]*(:.*)?$/i.test(p)) ||
    (process.platform === 'win32' && /[:*?"<>|]/.test(pedido))
  const alvo = resolve(raiz, pedido)
  if (estranho || !dentro(raiz, alvo) || !dentro(real(raiz), real(alvo))) {
    throw new ErroDoApp('fora-da-tarefa', pedido)
  }
  return alvo
}

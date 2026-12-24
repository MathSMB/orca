export type Acao = 'copiar' | 'colar' | 'apagar-palavra' | 'nova-linha' | null

interface Tecla {
  key: string
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  metaKey: boolean
}

/** O que o app faz com a tecla antes do terminal. `null`: ela segue para o programa. */
export function decidirTecla(tecla: Tecla, mac: boolean, temSelecao: boolean): Acao {
  const letra = tecla.key.toLowerCase()
  if (tecla.altKey) {
    return null
  }
  // Os programas não distinguem Shift+Enter de Enter; os agentes entendem Esc+Enter.
  if (letra === 'enter' && tecla.shiftKey && !tecla.ctrlKey && !tecla.metaKey) {
    return 'nova-linha'
  }
  if (letra === 'backspace' && tecla.ctrlKey && !tecla.metaKey) {
    return 'apagar-palavra'
  }
  const principal = mac ? tecla.metaKey && !tecla.ctrlKey : tecla.ctrlKey && !tecla.metaKey
  if (!principal) {
    return null
  }
  if (letra === 'v') {
    return 'colar'
  }
  // Sem seleção, Ctrl+C precisa chegar ao programa: é o que o interrompe.
  return letra === 'c' && temSelecao ? 'copiar' : null
}

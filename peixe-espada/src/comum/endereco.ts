/** O que foi digitado na barra vira um endereço: site, servidor local ou busca. */
export function lerEndereco(digitado: string): string {
  const texto = digitado.trim()
  if (/^https?:\/\//i.test(texto) && URL.canParse(texto)) {
    return new URL(texto).href
  }
  const semProtocolo = /^([\w.-]+|\[[\da-f:]+\])(:\d{1,5})?([/?#].*)?$/i.exec(texto)
  if (semProtocolo) {
    const [, host = '', porta] = semProtocolo
    const local = ehLocal(host)
    if ((local || porta || /\.[a-z]{2,}$/i.test(host)) && URL.canParse(`http://${texto}`)) {
      return new URL(`${local ? 'http' : 'https'}://${texto}`).href
    }
  }
  return `https://duckduckgo.com/?q=${encodeURIComponent(texto)}`
}

export const ehLocal = (host: string): boolean =>
  /^(localhost|127(\.\d+){3}|0\.0\.0\.0|\[::1\]|[\w-]+\.localhost)$/i.test(host)

/** Endereços de servidores locais que um programa anunciou no terminal. */
export function servidoresNoTexto(texto: string): string[] {
  // As cores podem cair no meio do endereço, como o Vite faz com a porta.
  // oxlint-disable-next-line no-control-regex
  const limpo = texto.replace(/\x1b\[[\d;]*m/g, '')
  const achados = limpo.matchAll(
    /https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\]):(\d{2,5})/g
  )
  return [...new Set([...achados].map((a) => `http://localhost:${a[1]}/`))]
}

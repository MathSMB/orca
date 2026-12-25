import { net, protocol } from 'electron'
import { join, normalize, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

export const ENDERECO_DO_APP = 'peixe://app/index.html'

/** Precisa rodar antes de o app ficar pronto. */
export function reservarProtocolo(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'peixe',
      privileges: { standard: true, secure: true, supportFetchAPI: true, codeCache: true }
    }
  ])
}

/** Serve só os arquivos da própria tela, e nada mais do disco. */
export function servirTela(): void {
  const raiz = join(import.meta.dirname, '../renderer')
  protocol.handle('peixe', (pedido) => {
    const { host, pathname } = new URL(pedido.url)
    const alvo = normalize(join(raiz, decodeURIComponent(pathname)))
    if (host !== 'app' || !alvo.startsWith(raiz + sep)) {
      return new Response(null, { status: 404 })
    }
    return net.fetch(pathToFileURL(alvo).toString())
  })
}

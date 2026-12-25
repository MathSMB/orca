import type { DidFailLoadEvent, PageTitleUpdatedEvent, WebviewTag } from 'electron'
import { create } from 'zustand'
import { trocarAba } from '../comum/layout'
import { app } from './estado'
import { ouvir } from './lib/sistema'

export interface EstadoDaPagina {
  titulo: string
  carregando: boolean
  podeVoltar: boolean
  podeAvancar: boolean
  falha: string
}

/** Onde cada página deve aparecer agora; sem lugar, ela fica escondida, mas viva. */
interface Navegadores {
  lugares: Record<string, { left: number; top: number; width: number; height: number }>
  paginas: Record<string, EstadoDaPagina>
}
export const useNavegadores = create<Navegadores>()(() => ({ lugares: {}, paginas: {} }))

const elementos = new Map<string, WebviewTag>()
export const pegarPagina = (id: string): WebviewTag | undefined => elementos.get(id)

export const definirLugar = (id: string, caixa: DOMRect | null): void =>
  useNavegadores.setState(({ lugares }) => {
    const { [id]: _, ...outros } = lugares
    return {
      lugares: caixa
        ? {
            ...outros,
            [id]: { left: caixa.left, top: caixa.top, width: caixa.width, height: caixa.height }
          }
        : outros
    }
  })

export const mudarPagina = (id: string, mudanca: Partial<EstadoDaPagina>): void =>
  useNavegadores.setState(({ paginas }) => ({
    paginas: {
      ...paginas,
      [id]: {
        titulo: '',
        carregando: false,
        podeVoltar: false,
        podeAvancar: false,
        falha: '',
        ...paginas[id],
        ...mudanca
      }
    }
  }))

/** Liga os avisos da página ao estado. Devolve como desligar. */
export function acompanhar(id: string, tarefaId: string, pagina: WebviewTag): () => void {
  elementos.set(id, pagina)
  const navegou = () => {
    mudarPagina(id, {
      podeVoltar: pagina.canGoBack(),
      podeAvancar: pagina.canGoForward(),
      falha: ''
    })
    const endereco = pagina.getURL()
    if (endereco && endereco !== 'about:blank') {
      app().mudarLayout(
        (l) =>
          trocarAba(l, id, (a) =>
            a.tipo === 'navegador' && a.endereco !== endereco ? { ...a, endereco } : a
          ),
        tarefaId
      )
    }
  }
  const comecou = () => mudarPagina(id, { carregando: true })
  const parou = () => mudarPagina(id, { carregando: false })
  const mudouTitulo = (e: PageTitleUpdatedEvent) => mudarPagina(id, { titulo: e.title })
  const falhou = (e: DidFailLoadEvent) => {
    // -3 é uma navegação trocada por outra, e não uma falha.
    if (e.isMainFrame && e.errorCode !== -3) {
      mudarPagina(id, { falha: e.errorDescription })
    }
  }
  pagina.addEventListener('did-start-loading', comecou)
  pagina.addEventListener('did-stop-loading', parou)
  pagina.addEventListener('page-title-updated', mudouTitulo)
  pagina.addEventListener('did-navigate', navegou)
  pagina.addEventListener('did-navigate-in-page', navegou)
  pagina.addEventListener('did-fail-load', falhou)
  return () => {
    pagina.removeEventListener('did-start-loading', comecou)
    pagina.removeEventListener('did-stop-loading', parou)
    pagina.removeEventListener('page-title-updated', mudouTitulo)
    pagina.removeEventListener('did-navigate', navegou)
    pagina.removeEventListener('did-navigate-in-page', navegou)
    pagina.removeEventListener('did-fail-load', falhou)
    elementos.delete(id)
  }
}

export function ligarNavegadores(): void {
  ouvir('navegador:abrir', ({ endereco }) => app().abrirNavegador(endereco))
  ouvir('navegador:tecla', (t) =>
    window.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: t.key,
        code: t.code,
        ctrlKey: t.control,
        metaKey: t.meta,
        shiftKey: t.shift,
        altKey: t.alt
      })
    )
  )
}

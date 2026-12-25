/** Roda dentro da página visitada. Devolve o elemento clicado, ou nada se o usuário desistir. */
function escolherNaPagina() {
  const w = window as unknown as { peixeParar?: () => void }
  w.peixeParar?.()
  return new Promise((responder) => {
    const caixa = document.createElement('div')
    caixa.style.cssText =
      'position:fixed;z-index:2147483647;pointer-events:none;border:2px solid #0f75cf;background:rgb(15 117 207/.14);border-radius:4px;display:none'
    document.documentElement.append(caixa)
    let atual: Element | null = null

    const mover = (e: MouseEvent) => {
      atual = document.elementFromPoint(e.clientX, e.clientY)
      const r = atual?.getBoundingClientRect()
      if (r) {
        Object.assign(caixa.style, {
          display: 'block',
          left: `${r.left}px`,
          top: `${r.top}px`,
          width: `${r.width}px`,
          height: `${r.height}px`
        })
      }
    }
    const seletor = (alvo: Element): string => {
      const partes: string[] = []
      for (let e: Element | null = alvo; e && partes.length < 6; e = e.parentElement) {
        if (e.id) {
          partes.unshift(`#${CSS.escape(e.id)}`)
          break
        }
        const nome = e.tagName.toLowerCase()
        const iguais = [...(e.parentElement?.children ?? [])].filter(
          (x) => x.tagName === e!.tagName
        )
        partes.unshift(iguais.length > 1 ? `${nome}:nth-of-type(${iguais.indexOf(e) + 1})` : nome)
      }
      return partes.join(' > ')
    }
    /** Em desenvolvimento, o React guarda o nome dos componentes que desenharam o elemento. */
    const componentes = (alvo: Element): string => {
      const chave = Object.keys(alvo).find((k) => k.startsWith('__reactFiber$'))
      const nomes: string[] = []
      type Fibra = { type?: { name?: string; displayName?: string } | string; return?: Fibra }
      let fibra = chave ? (alvo as unknown as Record<string, Fibra>)[chave] : undefined
      for (; fibra && nomes.length < 4; fibra = fibra.return) {
        const tipo = fibra.type
        const nome = tipo && typeof tipo !== 'string' ? (tipo.displayName ?? tipo.name) : ''
        if (nome) {
          nomes.push(nome)
        }
      }
      return nomes.join(' < ')
    }
    const terminar = (resposta: unknown) => {
      caixa.remove()
      window.removeEventListener('mousemove', mover, true)
      window.removeEventListener('click', clicar, true)
      window.removeEventListener('keydown', teclar, true)
      delete w.peixeParar
      responder(resposta)
    }
    const clicar = (e: MouseEvent) => {
      e.preventDefault()
      e.stopImmediatePropagation()
      const alvo = atual ?? (e.target as Element)
      const { x, y, width, height } = alvo.getBoundingClientRect()
      const resposta = {
        seletor: seletor(alvo),
        html: alvo.outerHTML.slice(0, 1500),
        texto: (alvo.textContent ?? '').trim().slice(0, 200),
        componentes: componentes(alvo),
        caixa: { x, y, width, height }
      }
      caixa.remove()
      // Dois quadros para o destaque sumir da foto.
      requestAnimationFrame(() => requestAnimationFrame(() => terminar(resposta)))
    }
    const teclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        terminar(null)
      }
    }
    window.addEventListener('mousemove', mover, true)
    window.addEventListener('click', clicar, true)
    window.addEventListener('keydown', teclar, true)
    w.peixeParar = () => terminar(null)
  })
}

export const APONTAR = `(${escolherNaPagina.toString()})()`
export const PARAR_DE_APONTAR = 'window.peixeParar?.()'

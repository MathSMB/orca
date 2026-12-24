// Roda dentro do app do usuário, na prévia. Só conversa com o painel do Peixe-espada.
;(() => {
  const PAINEL = '__PAINEL__'
  if (window.parent === window) return
  let ligado = false
  let caixa

  const textoProprio = (el) =>
    [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).filter(Boolean).join(' ').slice(0, 200)

  const descrever = (el) => {
    const nos = []
    for (let no = el; no && no !== document.documentElement && nos.length < 6; no = no.parentElement) {
      const atributos = {}
      for (const nome of ['name', 'placeholder', 'aria-label', 'alt', 'title', 'href', 'src', 'data-testid']) {
        const valor = no.getAttribute(nome)
        if (valor) atributos[nome] = valor.slice(0, 200)
      }
      nos.push({ tag: no.tagName.toLowerCase(), id: no.id || '', classes: [...no.classList].slice(0, 12), texto: textoProprio(no), atributos })
    }
    return nos
  }

  const enquadrar = (el) => {
    caixa ??= Object.assign(document.createElement('div'), { id: '__peixe-caixa' })
    const r = el.getBoundingClientRect()
    caixa.style.cssText = `position:fixed;z-index:2147483647;pointer-events:none;border:2px solid #4cc9f0;background:#4cc9f022;border-radius:4px;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;box-sizing:border-box`
    document.documentElement.append(caixa)
  }

  const desligar = () => {
    ligado = false
    caixa?.remove()
    document.documentElement.style.cursor = ''
  }

  addEventListener('message', (e) => {
    if (e.source !== window.parent || e.origin !== PAINEL) return
    if (e.data?.tipo === 'apontar') {
      if (!e.data.ligado) return desligar()
      ligado = true
      document.documentElement.style.cursor = 'crosshair'
    }
    if (e.data?.tipo === 'recarregar') location.reload()
  })
  addEventListener('mousemove', (e) => ligado && e.target instanceof Element && enquadrar(e.target), true)
  for (const tipo of ['pointerdown', 'mousedown', 'mouseup', 'pointerup']) {
    addEventListener(tipo, (e) => ligado && (e.preventDefault(), e.stopImmediatePropagation()), true)
  }
  addEventListener(
    'click',
    (e) => {
      if (!ligado || !(e.target instanceof Element)) return
      e.preventDefault()
      e.stopImmediatePropagation()
      ligado = false
      document.documentElement.style.cursor = ''
      parent.postMessage({ tipo: 'apontou', elemento: descrever(e.target), x: e.clientX, y: e.clientY, pagina: location.pathname }, PAINEL)
    },
    true
  )
  addEventListener('keydown', (e) => {
    if (!ligado || e.key !== 'Escape') return
    desligar()
    parent.postMessage({ tipo: 'desistiu' }, PAINEL)
  }, true)
  parent.postMessage({ tipo: 'pronta' }, PAINEL)
})()

const $ = (id) => document.getElementById(id)
const { content: senha, dataset } = document.querySelector('meta[name=peixe]')
const PREVIA = dataset.previa
const previa = $('previa')
let estado = { tarefas: [], incluidas: [], conflitos: [] }
let aberta = null
let aba = 'conversa'
let apontado = null
let destino = null

const novo = (tag, props = {}, ...filhos) => {
  const el = Object.assign(document.createElement(tag), props)
  el.append(...filhos)
  return el
}

function avisar(texto) {
  $('aviso').textContent = texto
  $('aviso').hidden = false
  clearTimeout(avisar.relogio)
  avisar.relogio = setTimeout(() => ($('aviso').hidden = true), 6000)
}

async function api(caminho, corpo) {
  const r = await fetch(`/api/${caminho}`, {
    method: corpo ? 'POST' : 'GET',
    headers: { 'x-peixe': senha, 'content-type': 'application/json' },
    body: corpo && JSON.stringify(corpo)
  })
  const dados = await r.json()
  if (!r.ok) throw new Error(dados.erro)
  return dados
}
const tentar = (acao) => acao.catch((e) => avisar(e.message))
const tarefa = (id) => estado.tarefas.find((t) => t.id === id)
const falarComPrevia = (dados) => previa.contentWindow.postMessage(dados, new URL(PREVIA).origin)

const ESTADOS = { nova: 'começando', trabalhando: 'trabalhando', pronta: 'pronta para ver', parada: 'parada', falhou: 'falhou' }

function situacao(t) {
  const briga = t.ligada && estado.conflitos.find((c) => c.id === t.id)
  if (briga) {
    const nomes = briga.com.map((id) => tarefa(id)?.nome).filter(Boolean).join(', ') || 'a versão atual'
    return novo('span', { className: 'briga', textContent: `fora do app: conflita com ${nomes}` })
  }
  const n = t.arquivos.length
  const arquivos = n ? ` · ${n} arquivo${n > 1 ? 's' : ''}` : ''
  return novo('span', { className: t.estado, textContent: ESTADOS[t.estado] + arquivos })
}

function desenhar() {
  $('projeto').textContent = estado.projeto
  document.title = `${estado.projeto} · Peixe-espada`
  $('contagem').textContent = estado.tarefas.length ? `${estado.incluidas.length} de ${estado.tarefas.length} no app` : ''
  $('vazio').hidden = estado.tarefas.length > 0
  $('camadas').replaceChildren(
    ...estado.tarefas.map((t) => {
      const li = novo('li', { className: `${t.id === aberta ? 'aberta' : ''} ${t.ligada ? '' : 'apagada'}` })
      li.style.setProperty('--cor', t.cor)
      const botao = novo('button', { className: 'camada', onclick: () => abrir(t.id) }, t.nome, situacao(t))
      const chave = novo('button', { className: 'chave', onclick: () => tentar(api(`tarefas/${t.id}/ligar`, { ligada: !t.ligada })) })
      chave.setAttribute('role', 'switch')
      chave.setAttribute('aria-checked', t.ligada)
      chave.setAttribute('aria-label', `${t.nome} no app`)
      li.append(botao, chave)
      return li
    })
  )
  const ligadas = estado.incluidas.map((id) => tarefa(id)?.nome).filter(Boolean)
  $('resumo').textContent = ligadas.length ? `Você está vendo: ${estado.ramoBase} + ${ligadas.join(' + ')}` : `Você está vendo: ${estado.ramoBase}, sem camadas`
  $('base').replaceChildren(`Base: ${estado.ramoBase} · Agente: ${estado.agente}`)
  if (estado.pendenciasNaBase) $('base').append(novo('span', { className: 'alerta', textContent: 'Há mudanças não commitadas na sua pasta; elas não aparecem aqui.' }))
  if (estado.erro) $('base').append(novo('span', { className: 'alerta', textContent: estado.erro }))
  if (aberta && !tarefa(aberta)) fechar()
  if (aberta) desenharDetalhe()
}

function desenharDetalhe() {
  const t = tarefa(aberta)
  $('detalhe').style.setProperty('--cor', t.cor)
  $('titulo').textContent = t.nome
  const trabalhando = t.estado === 'trabalhando'
  $('parar').hidden = !trabalhando
  $('aceitar').disabled = trabalhando || t.arquivos.length === 0
}

function mostrarConversa(conversa) {
  const lista = $('conversa')
  const noFim = lista.scrollHeight - lista.scrollTop - lista.clientHeight < 60
  lista.replaceChildren(...conversa.map((c) => novo('p', { className: c.de, textContent: c.texto.trim() || '…' })))
  if (noFim) lista.scrollTop = lista.scrollHeight
}

function mostrarMudancas(diff) {
  const linhas = diff.split('\n').slice(0, 4000).flatMap((l) => {
    if (l.startsWith('diff --git')) return [novo('div', { className: 'arquivo', textContent: l.replace(/^diff --git a\/.* b\//, '') })]
    if (/^(index|---|\+\+\+|new file|deleted file)/.test(l)) return []
    return [novo('div', { className: l[0] === '+' ? 'mais' : l[0] === '-' ? 'menos' : '', textContent: l || ' ' })]
  })
  $('mudancas').replaceChildren(diff ? novo('pre', {}, ...linhas) : novo('p', { textContent: 'Nada mudou ainda.' }))
}

async function carregarDetalhe() {
  const id = aberta
  const dados = await api(`tarefas/${id}`)
  if (id !== aberta) return
  mostrarConversa(dados.conversa)
  mostrarMudancas(dados.diff)
}

function abrir(id) {
  aberta = id
  $('detalhe').hidden = false
  desenhar()
  tentar(carregarDetalhe())
}
function fechar() {
  aberta = null
  $('detalhe').hidden = true
}

function apontar(ligado) {
  $('apontar').setAttribute('aria-pressed', ligado)
  if (ligado) $('balao').hidden = true
  falarComPrevia({ tipo: 'apontar', ligado })
}
function fecharBalao() {
  $('balao').hidden = true
  $('fala').value = ''
  apontar(false)
}

function escolherDestino(id) {
  destino = id
  for (const b of $('dono').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.id === (id ?? ''))
}

async function abrirBalao({ elemento, x, y, pagina }) {
  $('apontar').setAttribute('aria-pressed', false)
  const { certeza, candidatas } = await api('dono', { elemento })
  apontado = { elemento, pagina }
  const nomes = candidatas.map((c) => tarefa(c.id)).filter(Boolean)
  const frase = {
    alta: `Isso é da camada "${nomes[0]?.nome}".`,
    duvida: 'Pode ser de mais de uma camada. Qual delas?',
    nenhuma: 'Isso já existia antes das camadas. Vou criar uma nova.'
  }[certeza]
  const botao = (id, nome, cor) => {
    const b = novo('button', { type: 'button', textContent: nome, onclick: () => escolherDestino(id) })
    b.dataset.id = id ?? ''
    b.style.setProperty('--cor', cor)
    return b
  }
  $('dono').replaceChildren(novo('p', { textContent: frase }), ...nomes.map((t) => botao(t.id, t.nome, t.cor)), botao(null, 'Nova camada', 'var(--acento)'))
  escolherDestino(nomes[0]?.id ?? null)
  const balao = $('balao')
  balao.hidden = false
  const { clientWidth, clientHeight } = $('palco')
  balao.style.left = `${Math.max(12, Math.min(x + 22, clientWidth - balao.offsetWidth - 16))}px`
  balao.style.top = `${Math.max(12, Math.min(y + 26, clientHeight - balao.offsetHeight - 16))}px`
  $('fala').focus()
}

function contexto() {
  const [alvo] = apontado.elemento
  const marca = `<${alvo.tag}${alvo.id ? ` id="${alvo.id}"` : ''}${alvo.classes.length ? ` class="${alvo.classes.join(' ')}"` : ''}>`
  return `\n\n(Apontei para este elemento na página ${apontado.pagina}: ${marca}${alvo.texto ? ` com o texto "${alvo.texto}"` : ''})`
}

$('balao').onsubmit = (e) => {
  e.preventDefault()
  const fala = $('fala').value.trim()
  if (!fala) return
  const texto = fala + contexto()
  const envio = destino ? api(`tarefas/${destino}/pedir`, { texto }).then(() => destino) : api('tarefas', { pedido: texto, nome: fala.slice(0, 50) }).then((r) => r.id)
  tentar(envio.then((id) => (fecharBalao(), tarefa(id) && abrir(id))))
}
$('nova').onsubmit = (e) => {
  e.preventDefault()
  const pedido = $('pedido').value.trim()
  if (pedido) tentar(api('tarefas', { pedido }).then(({ id }) => (($('pedido').value = ''), abrir(id))))
}
$('continuar').onsubmit = (e) => {
  e.preventDefault()
  const texto = $('mais').value.trim()
  if (texto) tentar(api(`tarefas/${aberta}/pedir`, { texto }).then(() => ($('mais').value = '')))
}
for (const campo of document.querySelectorAll('textarea')) {
  campo.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault()
      campo.form.requestSubmit()
    }
  }
}
for (const b of document.querySelectorAll('[data-aba]')) {
  b.onclick = () => {
    aba = b.dataset.aba
    for (const outro of document.querySelectorAll('[data-aba]')) outro.setAttribute('aria-pressed', outro === b)
    $('conversa').hidden = aba !== 'conversa'
    $('mudancas').hidden = aba !== 'mudancas'
  }
}
$('apontar').onclick = () => apontar($('apontar').getAttribute('aria-pressed') !== 'true')
$('desistir').onclick = fecharBalao
$('fechar').onclick = () => (fechar(), desenhar())
$('recarregar').onclick = () => (previa.src = PREVIA)
$('abrir').href = PREVIA
$('parar').onclick = () => tentar(api(`tarefas/${aberta}/parar`, {}))
$('aceitar').onclick = () => {
  const t = tarefa(aberta)
  if (confirm(`Levar "${t.nome}" para a ${estado.ramoBase}?`)) tentar(api(`tarefas/${t.id}/aceitar`, {}))
}
$('descartar').onclick = () => {
  const t = tarefa(aberta)
  if (confirm(`Tirar "${t.nome}" do app? Uma cópia fica guardada no Git.`)) tentar(api(`tarefas/${t.id}/descartar`, {}))
}
addEventListener('keydown', (e) => e.key === 'Escape' && fecharBalao())
addEventListener('message', (e) => {
  if (e.source !== previa.contentWindow || e.origin !== new URL(PREVIA).origin) return
  if (e.data?.tipo === 'apontou') tentar(abrirBalao(e.data))
  if (e.data?.tipo === 'desistiu') $('apontar').setAttribute('aria-pressed', false)
})

const eventos = new EventSource(`/api/eventos?senha=${senha}`)
eventos.addEventListener('estado', (e) => {
  estado = JSON.parse(e.data)
  desenhar()
  // A camada pode ter sido aceita ou descartada enquanto o pedido ia.
  if (aberta) carregarDetalhe().catch(() => {})
})
eventos.addEventListener('conversa', (e) => {
  const { id, conversa } = JSON.parse(e.data)
  if (id === aberta) mostrarConversa(conversa)
})
eventos.addEventListener('combinada', () => falarComPrevia({ tipo: 'recarregar' }))
previa.src = PREVIA

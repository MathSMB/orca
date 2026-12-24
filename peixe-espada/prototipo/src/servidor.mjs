import { randomBytes, timingSafeEqual } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import http from 'node:http'
import { fileURLToPath } from 'node:url'

const web = (nome) => fileURLToPath(new URL(`../web/${nome}`, import.meta.url))
const ARQUIVOS = {
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/app.css': ['app.css', 'text/css; charset=utf-8']
}

async function lerJson(pedido) {
  let texto = ''
  for await (const parte of pedido) {
    texto += parte
    if (texto.length > 200_000) throw new Error('Pedido grande demais.')
  }
  return texto ? JSON.parse(texto) : {}
}

const exigirTexto = (valor, campo) => {
  if (typeof valor !== 'string' || !valor.trim()) throw new Error(`Falta ${campo}.`)
  return valor.trim().slice(0, 20_000)
}

/** O painel. Só atende esta máquina, e só quem abriu a página tem a senha da sessão. */
export async function abrirPainel({ oficina, previa, porta }) {
  const senha = randomBytes(24).toString('hex')
  const ouvintes = new Set()
  const enviar = (tipo, dados) => {
    for (const r of ouvintes) r.write(`event: ${tipo}\ndata: ${JSON.stringify(dados)}\n\n`)
  }
  oficina.on('estado', (e) => enviar('estado', e))
  oficina.on('conversa', (c) => enviar('conversa', c))
  // Servidor de desenvolvimento já atualiza a tela sozinho; recarregar apagaria o que você preencheu.
  if (!previa.comando) oficina.on('combinada', () => enviar('combinada', {}))

  const senhaCerta = (valor) => {
    const recebida = Buffer.from(String(valor ?? ''))
    return recebida.length === senha.length && timingSafeEqual(recebida, Buffer.from(senha))
  }

  const rotas = {
    'POST /api/tarefas': async (_, corpo) => ({ id: await oficina.criar(exigirTexto(corpo.pedido, 'o pedido'), corpo.nome?.trim()) }),
    'POST /api/dono': (_, corpo) => oficina.dono(Array.isArray(corpo.elemento) ? corpo.elemento : []),
    'GET /api/tarefas/:id': (id) => ({ conversa: oficina.achar(id).conversa, diff: oficina.fotos.get(id)?.diff ?? '' }),
    'POST /api/tarefas/:id/pedir': (id, corpo) => oficina.pedir(id, exigirTexto(corpo.texto, 'o texto')),
    'POST /api/tarefas/:id/ligar': (id, corpo) => oficina.ligar(id, corpo.ligada === true),
    'POST /api/tarefas/:id/parar': (id) => oficina.parar(id),
    'POST /api/tarefas/:id/aceitar': (id) => oficina.aceitar(id),
    'POST /api/tarefas/:id/descartar': (id) => oficina.descartar(id)
  }

  const servidor = http.createServer(async (pedido, resposta) => {
    const json = (codigo, dados) => {
      resposta.writeHead(codigo, { 'content-type': 'application/json' })
      resposta.end(JSON.stringify(dados ?? {}))
    }
    // Barra sites que apontem um domínio próprio para 127.0.0.1 (DNS rebinding).
    const { port } = servidor.address()
    if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(pedido.headers.host)) return json(403, { erro: 'Endereço não permitido.' })
    const url = new URL(pedido.url, `http://127.0.0.1:${port}`)
    try {
      if (url.pathname === '/') {
        const html = (await readFile(web('index.html'), 'utf8')).replace('__SENHA__', senha).replace('__PREVIA__', `http://127.0.0.1:${previa.porta}/`)
        resposta.writeHead(200, {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-store',
          'content-security-policy': `default-src 'self'; style-src 'self' 'unsafe-inline'; frame-src http://127.0.0.1:${previa.porta}; frame-ancestors 'none'; base-uri 'none'`
        })
        return resposta.end(html)
      }
      if (ARQUIVOS[url.pathname]) {
        const [nome, tipo] = ARQUIVOS[url.pathname]
        resposta.writeHead(200, { 'content-type': tipo, 'cache-control': 'no-store' })
        return resposta.end(await readFile(web(nome)))
      }
      if (!url.pathname.startsWith('/api/')) return json(404, { erro: 'Não existe.' })
      if (!senhaCerta(pedido.headers['x-peixe'] ?? url.searchParams.get('senha'))) return json(403, { erro: 'Sessão inválida. Recarregue a página.' })
      if (url.pathname === '/api/eventos') {
        resposta.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' })
        resposta.write(`event: estado\ndata: ${JSON.stringify(oficina.estado())}\n\n`)
        ouvintes.add(resposta)
        return pedido.on('close', () => ouvintes.delete(resposta))
      }
      const partes = url.pathname.split('/')
      const id = partes[2] === 'tarefas' ? partes[3] : undefined
      if (id) partes[3] = ':id'
      const rota = rotas[`${pedido.method} ${partes.join('/')}`]
      if (!rota) return json(404, { erro: 'Não existe.' })
      json(200, await rota(id, pedido.method === 'POST' ? await lerJson(pedido) : undefined))
    } catch (e) {
      json(400, { erro: e.message })
    }
  })
  await new Promise((ok, falha) => servidor.once('error', falha).listen(porta, '127.0.0.1', ok))
  return {
    endereco: `http://127.0.0.1:${servidor.address().port}`,
    fechar: () => {
      servidor.closeAllConnections()
      servidor.close()
    }
  }
}

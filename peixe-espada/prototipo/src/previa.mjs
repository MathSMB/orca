import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { readFile, realpath, stat } from 'node:fs/promises'
import http from 'node:http'
import net from 'node:net'
import { extname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { encerrar } from './agentes.mjs'

const APONTAR = readFileSync(fileURLToPath(new URL('../web/apontar.js', import.meta.url)), 'utf8')
const CAMINHO = '/__peixe/apontar.js'
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8'
}

const injetar = (html) => {
  const marca = `<script src="${CAMINHO}"></script>`
  const cabeca = /<head[^>]*>/i
  return cabeca.test(html) ? html.replace(cabeca, (h) => h + marca) : marca + html
}

/** Acha um arquivo dentro da pasta. Devolve null para fuga por ".." ou por link, e para .git. */
export async function acharArquivo(pasta, caminho) {
  let limpo
  try {
    limpo = decodeURIComponent(caminho)
  } catch {
    return null
  }
  if (limpo.includes('\0') || limpo.split(/[\\/]/).includes('.git')) return null
  try {
    const raiz = await realpath(pasta)
    let alvo = await realpath(join(raiz, limpo))
    if (alvo !== raiz && !alvo.startsWith(raiz + sep)) return null
    if ((await stat(alvo)).isDirectory()) {
      alvo = await realpath(join(alvo, 'index.html'))
      if (!alvo.startsWith(raiz + sep)) return null
    }
    return alvo
  } catch {
    return null
  }
}

/** Serve a pasta combinada, direto do disco ou na frente do servidor de desenvolvimento do projeto. */
export class Previa {
  constructor({ pasta, comando, porta, painel }) {
    Object.assign(this, { pasta, comando, porta, painel })
    this.registro = ''
  }

  async abrir() {
    this.servidor = http.createServer((pedido, resposta) => this.atender(pedido, resposta))
    this.servidor.on('upgrade', (pedido, soquete, inicio) => this.repassarSoquete(pedido, soquete, inicio))
    await new Promise((ok, falha) => this.servidor.once('error', falha).listen(this.porta, '127.0.0.1', ok))
    this.porta = this.servidor.address().port
    if (this.comando) this.iniciarApp()
  }

  async iniciarApp() {
    const livre = await portaLivre()
    this.app = spawn(this.comando, {
      cwd: this.pasta,
      shell: true,
      detached: process.platform !== 'win32',
      env: { ...process.env, PORT: String(livre), BROWSER: 'none', FORCE_COLOR: '0' },
      stdio: ['ignore', 'pipe', 'pipe']
    })
    this.alvo = { host: '127.0.0.1', port: livre }
    const ler = (texto) => {
      this.registro = (this.registro + texto).slice(-20_000)
      // Vite e outros ignoram PORT: vale o endereço que eles anunciam.
      const achado = this.registro.replace(/\u001b\[[\d;]*m/g, '').match(/https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0):(\d+)/)
      if (achado) this.alvo = { host: achado[1] === '[::1]' ? '::1' : achado[1] === '0.0.0.0' ? '127.0.0.1' : achado[1], port: Number(achado[2]) }
    }
    this.app.stdout.setEncoding('utf8').on('data', ler)
    this.app.stderr.setEncoding('utf8').on('data', ler)
    this.app.on('close', (codigo) => (this.registro += `\nO app parou (código ${codigo}).`))
  }

  async atender(pedido, resposta) {
    if (pedido.url === CAMINHO) {
      resposta.writeHead(200, { 'content-type': TIPOS['.js'], 'cache-control': 'no-store' })
      return resposta.end(APONTAR.replace('__PAINEL__', this.painel()))
    }
    if (this.comando) return this.repassar(pedido, resposta)
    const arquivo = await acharArquivo(this.pasta, new URL(pedido.url, 'http://x').pathname)
    if (!arquivo) {
      resposta.writeHead(404, { 'content-type': TIPOS['.html'] })
      return resposta.end(injetar('<p style="font:16px system-ui;padding:2rem">Página não encontrada nesta combinação de camadas.</p>'))
    }
    const tipo = TIPOS[extname(arquivo).toLowerCase()] ?? 'application/octet-stream'
    const corpo = await readFile(arquivo)
    resposta.writeHead(200, { 'content-type': tipo, 'cache-control': 'no-store' })
    resposta.end(tipo.startsWith('text/html') ? injetar(corpo.toString('utf8')) : corpo)
  }

  repassar(pedido, resposta) {
    const { host, port } = this.alvo ?? {}
    const ida = http.request(
      { host, port, method: pedido.method, path: pedido.url, headers: { ...pedido.headers, host: `localhost:${port}`, 'accept-encoding': 'identity' } },
      (volta) => {
        const cabecalhos = { ...volta.headers }
        if (!String(cabecalhos['content-type']).includes('text/html')) {
          resposta.writeHead(volta.statusCode, cabecalhos)
          return volta.pipe(resposta)
        }
        // A página precisa aceitar o script de apontar e ser exibida dentro do painel.
        for (const nome of ['content-length', 'content-security-policy', 'x-frame-options', 'transfer-encoding']) delete cabecalhos[nome]
        const partes = []
        volta.on('data', (p) => partes.push(p)).on('end', () => {
          resposta.writeHead(volta.statusCode, cabecalhos)
          resposta.end(injetar(Buffer.concat(partes).toString('utf8')))
        })
      }
    )
    ida.on('error', () => {
      if (resposta.headersSent) return resposta.destroy()
      resposta.writeHead(503, { 'content-type': TIPOS['.html'], 'retry-after': '1' })
      const texto = this.registro.slice(-2000).replace(/[&<]/g, (c) => (c === '&' ? '&amp;' : '&lt;'))
      resposta.end(`<meta http-equiv="refresh" content="1"><body style="font:15px system-ui;padding:2rem">Subindo o app…<pre style="white-space:pre-wrap;opacity:.7">${texto}</pre>`)
    })
    pedido.pipe(ida)
  }

  repassarSoquete(pedido, soquete, inicio) {
    if (!this.alvo) return soquete.destroy()
    const { host, port } = this.alvo
    const ida = net.connect(port, host, () => {
      const linhas = [`${pedido.method} ${pedido.url} HTTP/1.1`]
      for (let i = 0; i < pedido.rawHeaders.length; i += 2) {
        const nome = pedido.rawHeaders[i]
        const chave = nome.toLowerCase()
        const valor = chave === 'host' ? `localhost:${port}` : chave === 'origin' ? `http://localhost:${port}` : pedido.rawHeaders[i + 1]
        linhas.push(`${nome}: ${valor}`)
      }
      ida.write(`${linhas.join('\r\n')}\r\n\r\n`)
      ida.write(inicio)
      ida.pipe(soquete).pipe(ida)
    })
    ida.on('error', () => soquete.destroy())
    soquete.on('error', () => ida.destroy())
  }

  fechar() {
    if (this.app) encerrar(this.app)
    this.servidor?.closeAllConnections()
    this.servidor?.close()
  }
}

const portaLivre = () =>
  new Promise((ok) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address()
      s.close(() => ok(port))
    })
  })

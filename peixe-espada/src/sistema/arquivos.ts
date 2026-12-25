import { createHash } from 'node:crypto'
import { existsSync, statSync, watch, type FSWatcher } from 'node:fs'
import { mkdir, readdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { dirname, extname, isAbsolute, join, relative } from 'node:path'
import { ErroDoApp, type Entrada, type Lido } from '../comum/contrato'
import { caminhoSeguro } from './caminhos'
import { consultar } from './git'

const LIMITE_DE_TEXTO = 8 * 1024 * 1024
const LIMITE_DE_LISTA = 60_000

const imagens: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.bmp': 'image/bmp',
  '.svg': 'image/svg+xml'
}

const marca = (dados: Buffer): string => createHash('sha1').update(dados).digest('hex')
const comBarras = (caminho: string): string => caminho.replaceAll('\\', '/')

/** Texto e codificação, ou `null` quando não é texto. */
export function decodificar(dados: Buffer): { texto: string; estranha: boolean } | null {
  if (dados.subarray(0, 8000).includes(0)) {
    return null
  }
  try {
    // A marca de ordem de bytes fica no texto, para voltar ao disco igual.
    const texto = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(dados)
    return { texto, estranha: false }
  } catch {
    return { texto: new TextDecoder('windows-1252').decode(dados), estranha: true }
  }
}

export async function ler(raiz: string, caminho: string): Promise<Lido> {
  const alvo = caminhoSeguro(raiz, caminho)
  const info = await stat(alvo).catch(() => null)
  if (!info?.isFile()) {
    throw new ErroDoApp('arquivo-ausente', caminho)
  }
  const tipoDeImagem = imagens[extname(alvo).toLowerCase()]
  if (info.size > (tipoDeImagem ? 4 : 1) * LIMITE_DE_TEXTO) {
    return { tipo: 'outro', tamanho: info.size }
  }
  const dados = await readFile(alvo)
  if (tipoDeImagem) {
    return {
      tipo: 'imagem',
      endereco: `data:${tipoDeImagem};base64,${dados.toString('base64')}`,
      tamanho: info.size
    }
  }
  const lido = decodificar(dados)
  return lido
    ? { tipo: 'texto', texto: lido.texto, versao: marca(dados), somenteLeitura: lido.estranha }
    : { tipo: 'outro', tamanho: info.size }
}

/** Só grava se o disco ainda tem a versão que a tela leu: o agente edita os mesmos arquivos. */
export async function gravar(
  raiz: string,
  caminho: string,
  texto: string,
  versao: string | null
): Promise<string> {
  const alvo = caminhoSeguro(raiz, caminho)
  const noDisco = await readFile(alvo).then(marca, () => null)
  if (noDisco !== versao) {
    throw new ErroDoApp('mudou-no-disco', caminho)
  }
  const dados = Buffer.from(texto, 'utf8')
  await mkdir(dirname(alvo), { recursive: true })
  await writeFile(alvo, dados)
  return marca(dados)
}

export async function listar(raiz: string, pasta: string): Promise<Entrada[]> {
  const alvo = caminhoSeguro(raiz, pasta)
  const itens = await readdir(alvo, { withFileTypes: true }).catch(() => {
    throw new ErroDoApp('pasta-ausente', pasta)
  })
  const ordem = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
  const entradas = await Promise.all(
    itens
      .filter((item) => item.name !== '.git' && item.name !== '.DS_Store')
      .map(async (item) => ({
        nome: item.name,
        pasta: item.isSymbolicLink()
          ? await stat(join(alvo, item.name)).then(
              (s) => s.isDirectory(),
              () => false
            )
          : item.isDirectory()
      }))
  )
  return entradas.toSorted(
    (a, b) => Number(b.pasta) - Number(a.pasta) || ordem.compare(a.nome, b.nome)
  )
}

export async function criar(raiz: string, caminho: string, pasta: boolean): Promise<void> {
  const alvo = caminhoSeguro(raiz, caminho)
  if (existsSync(alvo)) {
    throw new ErroDoApp('ja-existe', caminho)
  }
  await mkdir(pasta ? alvo : dirname(alvo), { recursive: true })
  if (!pasta) {
    await writeFile(alvo, '', { flag: 'wx' })
  }
}

export async function renomear(raiz: string, de: string, para: string): Promise<void> {
  const origem = caminhoSeguro(raiz, de)
  const destino = caminhoSeguro(raiz, para)
  // Mudar só maiúsculas aponta para o mesmo arquivo no Windows e no Mac.
  if (existsSync(destino) && origem.toLowerCase() !== destino.toLowerCase()) {
    throw new ErroDoApp('ja-existe', para)
  }
  await mkdir(dirname(destino), { recursive: true })
  await rename(origem, destino)
}

/** Todos os arquivos, para o "ir para arquivo". Com Git, o que ele ignora fica de fora. */
export async function todos(raiz: string, git: boolean): Promise<string[]> {
  if (git) {
    const saida = await consultar(raiz, [
      'ls-files',
      '-z',
      '--cached',
      '--others',
      '--exclude-standard',
      '--deduplicate'
    ])
    return saida.split('\0').filter(Boolean).slice(0, LIMITE_DE_LISTA)
  }
  const achados: string[] = []
  const fila = [raiz]
  for (const pasta of fila) {
    const itens = await readdir(pasta, { withFileTypes: true }).catch(() => [])
    for (const item of itens) {
      const caminho = join(pasta, item.name)
      if (item.isDirectory() && !/^(node_modules|\.git)$/.test(item.name)) {
        fila.push(caminho)
      } else if (item.isFile()) {
        achados.push(comBarras(relative(raiz, caminho)))
      }
    }
    if (achados.length > LIMITE_DE_LISTA) {
      break
    }
  }
  return achados
}

/** Textos do terminal que são mesmo arquivos da tarefa, para virarem links. */
export function achar(raiz: string, textos: string[]): (string | null)[] {
  return textos.map((texto) => {
    try {
      const pedido = isAbsolute(texto) ? relative(raiz, texto) : texto
      const alvo = caminhoSeguro(raiz, pedido)
      return statSync(alvo).isFile() ? comBarras(relative(raiz, alvo)) : null
    } catch {
      return null
    }
  })
}

/** Observa só as pastas que estão à vista: observar tudo pesa e esbarra no node_modules. */
export class Observador {
  private readonly vigias = new Map<string, FSWatcher>()
  private readonly avisos = new Map<string, NodeJS.Timeout>()

  constructor(private readonly aoMudar: (pasta: string) => void) {}

  observar(raiz: string, pastas: string[]): void {
    const querer = new Map(pastas.map((p) => [caminhoSeguro(raiz, p), p]))
    for (const [alvo, vigia] of this.vigias) {
      if (!querer.has(alvo)) {
        vigia.close()
        this.vigias.delete(alvo)
      }
    }
    for (const [alvo, pasta] of querer) {
      if (!this.vigias.has(alvo) && existsSync(alvo)) {
        try {
          const vigia = watch(alvo, () => this.avisar(pasta))
          // Pasta apagada: o vigia dela não serve mais, e isso não é um erro.
          vigia.on('error', () => vigia.close())
          this.vigias.set(alvo, vigia)
        } catch {
          // Limite de vigias do sistema: a lista só deixa de se atualizar sozinha.
        }
      }
    }
  }

  private avisar(pasta: string): void {
    clearTimeout(this.avisos.get(pasta))
    this.avisos.set(
      pasta,
      setTimeout(() => {
        this.avisos.delete(pasta)
        this.aoMudar(pasta)
      }, 120)
    )
  }

  parar(): void {
    this.vigias.forEach((vigia) => vigia.close())
    this.vigias.clear()
  }
}

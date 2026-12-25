import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { rgPath } from '@vscode/ripgrep'
import { ErroDoApp, type Achado, type Busca } from '../comum/contrato'

const LIMITE = 2000
// O programa não roda de dentro do pacote do app; o instalador deixa uma cópia ao lado.
const programa = rgPath.replace(/\bapp\.asar\b/, 'app.asar.unpacked')

interface Linha {
  type: string
  data: {
    path?: { text?: string }
    lines?: { text?: string }
    line_number?: number
    submatches?: { start: number; end: number }[]
  }
}

let anterior: AbortController | null = null

/** Uma busca nova cancela a anterior: só interessa a última coisa digitada. */
export function buscar(raiz: string, busca: Busca): Promise<{ achados: Achado[]; mais: boolean }> {
  anterior?.abort()
  const atual = new AbortController()
  anterior = atual
  const args = [
    '--no-config',
    '--json',
    '--hidden',
    '--glob=!.git',
    '--max-columns=2000',
    busca.maiusculas ? '--case-sensitive' : '--ignore-case',
    ...(busca.regex ? [] : ['--fixed-strings']),
    ...(busca.palavra ? ['--word-regexp'] : []),
    ...(busca.em ? [`--glob=${busca.em}`] : []),
    `--regexp=${busca.texto}`,
    '--',
    '.'
  ]
  return new Promise((pronto, falhou) => {
    const processo = spawn(programa, args, { cwd: raiz, windowsHide: true, signal: atual.signal })
    const achados: Achado[] = []
    let mais = false
    let erros = ''
    processo.stderr.on('data', (d: Buffer) => (erros = (erros + d.toString()).slice(-2000)))
    processo.stdin.end()
    const linhas = createInterface({ input: processo.stdout })
    linhas.on('line', (texto) => {
      const { type, data } = JSON.parse(texto) as Linha
      const caminho = data.path?.text
      const conteudo = data.lines?.text
      if (type !== 'match' || mais || !caminho || conteudo === undefined) {
        return
      }
      if (achados.length >= LIMITE) {
        mais = true
        processo.kill()
        return
      }
      const bytes = Buffer.from(conteudo)
      // O ripgrep conta em bytes; a tela, em letras.
      const letras = (ate: number) => bytes.subarray(0, ate).toString().length
      const trechos = (data.submatches ?? []).map((s) => [letras(s.start), letras(s.end)] as const)
      const recuo = Math.max(0, (trechos[0]?.[0] ?? 0) - 60)
      achados.push({
        caminho: caminho.replace(/^\.[\\/]/, '').replaceAll('\\', '/'),
        linha: data.line_number ?? 1,
        coluna: (trechos[0]?.[0] ?? 0) + 1,
        texto: conteudo.slice(recuo, recuo + 240).trimEnd(),
        trechos: trechos.map(([a, b]) => [a - recuo, b - recuo])
      })
    })
    processo.on('error', (erro) => {
      falhou(new ErroDoApp(atual.signal.aborted ? 'cancelado' : 'busca-falhou', erro.message))
    })
    processo.on('close', (codigo) => {
      if (codigo === 2 && achados.length === 0) {
        falhou(new ErroDoApp('busca-falhou', erros.trim().split('\n').at(-1) ?? ''))
      } else {
        // As últimas linhas ainda podem estar na fila de leitura.
        setImmediate(() => pronto({ achados, mais }))
      }
    })
  })
}

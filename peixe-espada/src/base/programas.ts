import { execFile, spawn } from 'node:child_process'
import { accessSync, constants, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, join } from 'node:path'
import { ErroDoApp } from '../comum/contrato'

const windows = process.platform === 'win32'
const achados = new Map<string, string>()

/**
 * Onde instaladores costumam pôr programas. Um recém-instalado ainda não está no PATH do app, que é
 * uma cópia feita quando ele abriu.
 */
const lugaresComuns = (): string[] =>
  windows
    ? [
        join(homedir(), '.local', 'bin'),
        join(process.env.APPDATA ?? homedir(), 'npm'),
        join(process.env.ProgramFiles ?? 'C:\\Program Files', 'GitHub CLI'),
        join(process.env.ProgramFiles ?? 'C:\\Program Files', 'Git', 'cmd')
      ]
    : [join(homedir(), '.local', 'bin'), '/opt/homebrew/bin', '/usr/local/bin']

/**
 * Caminho completo de um programa. No Windows, chamar só pelo nome procuraria antes na pasta do
 * projeto, e um `git.exe` malicioso dentro dele seria executado.
 */
export function acharPrograma(nome: string): string | null {
  const conhecido = achados.get(nome)
  if (conhecido) {
    return conhecido
  }
  const extensoes = windows ? ['.exe', '.cmd', '.bat', '.ps1'] : ['']
  for (const parte of [...(process.env.PATH ?? '').split(delimiter), ...lugaresComuns()]) {
    const pasta = parte.trim().replace(/^"|"$/g, '')
    for (const extensao of pasta ? extensoes : []) {
      const caminho = join(pasta, nome + extensao)
      try {
        accessSync(caminho, constants.X_OK)
        if (statSync(caminho).isFile()) {
          achados.set(nome, caminho)
          return caminho
        }
      } catch {
        // Não está nesta pasta.
      }
    }
  }
  return null
}

export const esquecerProgramas = () => achados.clear()

export interface OpcoesDeRodar {
  pasta?: string
  entrada?: string
  prazo?: number
  env?: Record<string, string>
  /** Códigos de saída que não são erro. */
  aceitos?: number[]
  sinal?: AbortSignal
}

const LIMITE_DE_SAIDA = 64 * 1024 * 1024

export async function rodarBruto(
  nome: string,
  args: string[],
  opcoes: OpcoesDeRodar = {}
): Promise<Buffer> {
  const programa = acharPrograma(nome)
  if (!programa) {
    throw new ErroDoApp('programa-ausente', nome)
  }
  return new Promise((pronto, falhou) => {
    const processo = spawn(programa, args, {
      cwd: opcoes.pasta,
      env: { ...process.env, ...opcoes.env },
      windowsHide: true,
      signal: opcoes.sinal,
      timeout: opcoes.prazo ?? 30_000
    })
    const saida: Buffer[] = []
    let tamanho = 0
    let erros = ''
    processo.stdout.on('data', (parte: Buffer) => {
      tamanho += parte.length
      if (tamanho > LIMITE_DE_SAIDA) {
        processo.kill()
      } else {
        saida.push(parte)
      }
    })
    processo.stderr.on('data', (parte: Buffer) => {
      erros = (erros + parte.toString()).slice(-8000)
    })
    processo.on('error', (erro) => falhou(new ErroDoApp(`${nome}-falhou`, erro.message)))
    processo.on('close', (codigo, sinal) => {
      if (codigo === 0 || (codigo !== null && opcoes.aceitos?.includes(codigo))) {
        pronto(Buffer.concat(saida))
      } else {
        const motivo = sinal ? `interrompido (${sinal})` : `código ${codigo}`
        falhou(new ErroDoApp(`${nome}-falhou`, erros.trim() || motivo))
      }
    })
    // Quem fecha antes de ler tudo não deve derrubar o app.
    processo.stdin.on('error', () => {})
    processo.stdin.end(opcoes.entrada ?? '')
  })
}

export const rodar = async (nome: string, args: string[], opcoes?: OpcoesDeRodar) =>
  (await rodarBruto(nome, args, opcoes)).toString('utf8')

/** App aberto pelo ícone no Mac recebe um PATH mínimo; o do usuário só existe no shell dele. */
export function carregarPathDoMac(): Promise<void> {
  if (process.platform !== 'darwin') {
    return Promise.resolve()
  }
  return new Promise((pronto) => {
    const shell = process.env.SHELL ?? '/bin/zsh'
    execFile(shell, ['-ilc', 'printf "\\n__PATH__%s" "$PATH"'], { timeout: 5000 }, (_e, saida) => {
      const path = saida?.split('__PATH__')[1]?.trim()
      if (path) {
        process.env.PATH = path
      }
      pronto()
    })
  })
}

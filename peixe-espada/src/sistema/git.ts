import { rodar, rodarBruto, type OpcoesDeRodar } from '../base/programas'

const ajustes = ['-c', 'core.quotepath=off', '-c', 'core.longpaths=true', '-c', 'color.ui=false']
const ambiente = { GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C.UTF-8', LANGUAGE: 'en' }

const opcoesDe = (pasta: string, opcoes: OpcoesDeRodar): OpcoesDeRodar => ({
  ...opcoes,
  pasta,
  env: { ...ambiente, ...opcoes.env }
})

export const git = (pasta: string, args: string[], opcoes: OpcoesDeRodar = {}): Promise<string> =>
  rodar('git', [...ajustes, ...args], opcoesDe(pasta, opcoes))

export const gitBruto = (
  pasta: string,
  args: string[],
  opcoes: OpcoesDeRodar = {}
): Promise<Buffer> => rodarBruto('git', [...ajustes, ...args], opcoesDe(pasta, opcoes))

/** Só leitura: não disputa a trava do índice com o agente que está trabalhando na mesma pasta. */
export const consultar = (pasta: string, args: string[], opcoes: OpcoesDeRodar = {}) =>
  git(pasta, args, { ...opcoes, env: { GIT_OPTIONAL_LOCKS: '0' } })

const filas = new Map<string, Promise<unknown>>()

/** Operações que gravam no mesmo repositório esperam a vez; juntas, disputariam a trava do Git. */
export function emFila<T>(chave: string, fazer: () => Promise<T>): Promise<T> {
  const vez = (filas.get(chave) ?? Promise.resolve()).then(fazer, fazer)
  filas.set(chave, vez)
  const limpar = () => {
    if (filas.get(chave) === vez) {
      filas.delete(chave)
    }
  }
  vez.then(limpar, limpar)
  return vez
}

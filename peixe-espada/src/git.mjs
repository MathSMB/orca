import { execFile } from 'node:child_process'

/** Roda git e devolve {codigo, saida, erro}. Só rejeita se o código não estiver em `aceitos`. */
export function git(pasta, args, { aceitos = [0], env = {} } = {}) {
  return new Promise((resolve, reject) => {
    execFile(
      'git',
      args,
      { cwd: pasta, env: { ...process.env, ...env }, maxBuffer: 64 * 1024 * 1024 },
      (falha, saida, erro) => {
        const codigo = falha ? falha.code : 0
        if (aceitos.includes(codigo)) resolve({ codigo, saida, erro })
        else reject(new Error(`git ${args[0]}: ${(erro || falha?.message || '').trim()}`))
      }
    )
  })
}

export const linha = async (pasta, args, opcoes) =>
  (await git(pasta, args, opcoes)).saida.trim()

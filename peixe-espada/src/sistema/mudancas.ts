import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { isAbsolute, join } from 'node:path'
import { ErroDoApp, type Comparacao } from '../comum/contrato'
import {
  lerCommits,
  lerEstado,
  lerNomes,
  type Commit,
  type EstadoDoGit,
  type Mudanca
} from '../comum/mudancas'
import { lerRemendo, type ArquivoDoRemendo } from '../comum/remendo'
import { decodificar } from './arquivos'
import { caminhoSeguro } from './caminhos'
import { consultar, emFila, git, gitBruto } from './git'

const consultando = new Map<string, Promise<EstadoDoGit>>()

/** Pedidos iguais ao mesmo tempo viram uma consulta só. */
export function estado(pasta: string): Promise<EstadoDoGit> {
  const emCurso = consultando.get(pasta)
  if (emCurso) {
    return emCurso
  }
  const nova = lerTudo(pasta).finally(() => consultando.delete(pasta))
  consultando.set(pasta, nova)
  return nova
}

async function lerTudo(pasta: string): Promise<EstadoDoGit> {
  const [saida, pastaDoGit] = await Promise.all([
    consultar(pasta, ['status', '--porcelain=v2', '--branch', '-z', '--untracked-files=all']),
    consultar(pasta, ['rev-parse', '--git-dir'])
  ])
  const relativa = pastaDoGit.trim()
  const dentro = isAbsolute(relativa) ? relativa : join(pasta, relativa)
  const existe = (nome: string) => existsSync(join(dentro, nome))
  return {
    ...lerEstado(saida),
    emCurso: existe('MERGE_HEAD')
      ? 'merge'
      : existe('rebase-merge') || existe('rebase-apply')
        ? 'rebase'
        : existe('CHERRY_PICK_HEAD')
          ? 'cherry-pick'
          : null
  }
}

/** Onde esta branch se separou da original; é contra isso que se vê "tudo o que a tarefa fez". */
async function separacao(pasta: string, base: string | null): Promise<string> {
  for (const origem of [base, 'origin/HEAD', 'main', 'master']) {
    if (origem) {
      const ponto = await consultar(pasta, ['merge-base', 'HEAD', origem]).catch(() => '')
      if (ponto) {
        return ponto.trim()
      }
    }
  }
  return 'HEAD'
}

export async function desdeABase(pasta: string, base: string | null): Promise<Mudanca[]> {
  const ponto = await separacao(pasta, base)
  const [nomes, novos] = await Promise.all([
    consultar(pasta, ['diff', '--name-status', '-z', '--find-renames', ponto, '--']),
    consultar(pasta, ['ls-files', '--others', '--exclude-standard', '-z'])
  ])
  return [
    ...lerNomes(nomes),
    ...novos
      .split('\0')
      .filter(Boolean)
      .map((caminho) => ({ caminho, letra: '?' as const }))
  ].toSorted((a, b) => a.caminho.localeCompare(b.caminho))
}

/** Tudo o que a tarefa mudou, linha a linha, para revisar numa página só. */
export async function revisao(pasta: string, base: string | null): Promise<ArquivoDoRemendo[]> {
  const ponto = await separacao(pasta, base)
  const [texto, novos] = await Promise.all([
    consultar(pasta, [
      'diff',
      '--no-ext-diff',
      '--no-textconv',
      '--find-renames',
      '--src-prefix=a/',
      '--dst-prefix=b/',
      ponto,
      '--'
    ]),
    consultar(pasta, ['ls-files', '--others', '--exclude-standard', '-z'])
  ])
  const soltos = await Promise.all(
    novos
      .split('\0')
      .filter(Boolean)
      .slice(0, 200)
      .map(async (caminho): Promise<ArquivoDoRemendo> => {
        const lido = await conteudo(readFile(caminhoSeguro(pasta, caminho)))
        const linhas = lido ? lido.replace(/\n$/, '').split('\n').slice(0, 5000) : []
        const mais = linhas.map((l, i) => ({
          tipo: 'mais' as const,
          antes: null,
          depois: i + 1,
          texto: l
        }))
        return {
          caminho,
          antigo: null,
          situacao: 'novo',
          binario: lido === false,
          mais: mais.length,
          menos: 0,
          trechos: mais.length > 0 ? [mais] : []
        }
      })
  )
  return [...lerRemendo(texto), ...soltos]
}

async function conteudo(dados: Promise<Buffer>): Promise<string | null | false> {
  const lido = await dados.catch(() => null)
  if (!lido) {
    return null
  }
  return lido.length > 4_000_000 ? false : (decodificar(lido)?.texto ?? false)
}

export async function comparar(
  pasta: string,
  caminho: string,
  contra: 'indice' | 'ultimo' | 'base',
  base: string | null,
  antigo = caminho
): Promise<Comparacao> {
  const alvo = caminhoSeguro(pasta, caminho)
  caminhoSeguro(pasta, antigo)
  const mostrar = (ref: string) => gitBruto(pasta, ['cat-file', 'blob', ref])
  const referencia = {
    indice: () => `:0:${caminho}`,
    ultimo: () => `HEAD:${antigo}`,
    base: async () => `${await separacao(pasta, base)}:${antigo}`
  }[contra]
  const [antes, depois] = await Promise.all([
    conteudo(Promise.resolve(referencia()).then(mostrar)),
    conteudo(contra === 'ultimo' ? mostrar(`:0:${caminho}`) : readFile(alvo))
  ])
  return antes === false || depois === false
    ? { tipo: 'binario' }
    : { tipo: 'texto', antes: antes ?? '', depois, noDisco: contra !== 'ultimo' && depois !== null }
}

/** Caminhos vão pela entrada: não há limite de tamanho nem nome que pareça opção. */
const comCaminhos = (pasta: string, args: string[], caminhos: string[]) =>
  git(pasta, ['--literal-pathspecs', ...args, '--pathspec-from-file=-', '--pathspec-file-nul'], {
    entrada: caminhos.join('\0')
  })

const temCommit = (pasta: string) =>
  consultar(pasta, ['rev-parse', '--verify', '--quiet', 'HEAD']).then(
    () => true,
    () => false
  )

export const preparar = (pasta: string, caminhos: string[]) =>
  emFila(pasta, () => comCaminhos(pasta, ['add', '--all'], caminhos))

export const despreparar = (pasta: string, caminhos: string[]) =>
  emFila(pasta, async () =>
    (await temCommit(pasta))
      ? comCaminhos(pasta, ['reset', '--quiet'], caminhos)
      : comCaminhos(pasta, ['rm', '--cached', '--quiet', '-r'], caminhos)
  )

/** Desfaz edições. Arquivo que o Git não conhece vai para a lixeira, e não some de vez. */
export const descartar = (
  pasta: string,
  caminhos: string[],
  paraALixeira: (caminho: string) => Promise<void>
) =>
  emFila(pasta, async () => {
    const { mudancas } = await estado(pasta)
    const novos = new Set(mudancas.filter((m) => m.letra === '?').map((m) => m.caminho))
    const conhecidos = caminhos.filter((c) => !novos.has(c))
    if (conhecidos.length > 0) {
      await comCaminhos(pasta, ['restore', '--worktree'], conhecidos)
    }
    for (const caminho of caminhos.filter((c) => novos.has(c))) {
      await paraALixeira(caminhoSeguro(pasta, caminho))
    }
  })

export const commitar = (pasta: string, mensagem: string) =>
  emFila(pasta, async () => {
    const { preparados, conflitos } = await estado(pasta)
    if (conflitos.length > 0) {
      throw new ErroDoApp('ha-conflitos')
    }
    // Como no VS Code: sem nada preparado, vai tudo.
    if (preparados.length === 0) {
      await git(pasta, ['add', '--all'])
    }
    await git(pasta, ['commit', '--file=-'], { entrada: mensagem, prazo: 10 * 60_000 })
  })

export const enviar = (pasta: string) =>
  emFila(pasta, async () => {
    const { remoto, ramo } = await estado(pasta)
    if (!ramo) {
      throw new ErroDoApp('sem-branch')
    }
    const remotos = (await consultar(pasta, ['remote'])).split('\n').filter(Boolean)
    const destino = remotos.includes('origin') ? 'origin' : remotos[0]
    if (!destino) {
      throw new ErroDoApp('sem-remoto')
    }
    // `HEAD:refs/heads/…` evita mandar para uma branch de outro nome por engano.
    await git(
      pasta,
      ['push', ...(remoto ? [] : ['--set-upstream']), destino, `HEAD:refs/heads/${ramo}`],
      { prazo: 10 * 60_000 }
    )
  })

export const puxar = (pasta: string) =>
  emFila(pasta, async () => {
    const preferencia = await consultar(pasta, ['config', '--get', 'pull.rebase'], {
      aceitos: [1]
    })
    await git(pasta, ['pull', '--no-edit', ...(preferencia.trim() ? [] : ['--no-rebase'])], {
      prazo: 10 * 60_000
    })
  })

export const resolver = (pasta: string, caminho: string, lado: 'meu' | 'deles' | 'editado') =>
  emFila(pasta, async () => {
    caminhoSeguro(pasta, caminho)
    if (lado !== 'editado') {
      const qual = lado === 'meu' ? '--ours' : '--theirs'
      await comCaminhos(pasta, ['checkout', qual], [caminho])
    }
    await comCaminhos(pasta, ['add'], [caminho])
  })

export const abortar = (pasta: string) =>
  emFila(pasta, async () => {
    const { emCurso } = await estado(pasta)
    if (emCurso) {
      await git(pasta, [emCurso, '--abort'])
    }
  })

export async function historico(pasta: string, pular: number): Promise<Commit[]> {
  if (!(await temCommit(pasta))) {
    return []
  }
  const saida = await consultar(pasta, [
    'log',
    '--topo-order',
    '--max-count=150',
    `--skip=${pular}`,
    '--decorate-refs-exclude=refs/remotes/*/HEAD',
    '--format=%H%x1f%P%x1f%an%x1f%at%x1f%s%x1f%D%x1e'
  ])
  return lerCommits(saida)
}

export async function arquivosDoCommit(pasta: string, hash: string): Promise<Mudanca[]> {
  const args = ['diff-tree', '--root', '--no-commit-id', '-r', '-m', '--first-parent', '-M', '-z']
  return lerNomes(await consultar(pasta, [...args, '--name-status', hash]))
}

/** As mudanças em texto, para a IA escrever a mensagem. */
export async function resumo(pasta: string): Promise<string> {
  const { preparados } = await estado(pasta)
  const args = preparados.length > 0 ? ['--cached'] : (await temCommit(pasta)) ? ['HEAD'] : []
  const [nomes, texto] = await Promise.all([
    consultar(pasta, ['diff', ...args, '--stat=120']),
    consultar(pasta, ['diff', ...args, '--no-ext-diff', '--unified=2'])
  ])
  const { mudancas } = await estado(pasta)
  const novos = mudancas.filter((m) => m.letra === '?').map((m) => m.caminho)
  const listaDeNovos = preparados.length === 0 && novos.length > 0 ? novos.slice(0, 100) : []
  return `${nomes}\n${listaDeNovos.map((n) => `novo: ${n}`).join('\n')}\n${texto.slice(0, 60_000)}`
}

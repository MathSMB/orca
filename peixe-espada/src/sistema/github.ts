import { acharPrograma, rodar } from '../base/programas'
import {
  ErroDoApp,
  type Checagem,
  type ComentarioDoPR,
  type IssueDoGitHub,
  type PR
} from '../comum/contrato'
import { consultar } from './git'

export interface RepoDoGitHub {
  dono: string
  nome: string
}

/** Só github.com: `gh` sabe entrar nele com a conta do usuário, sem o app ver a senha. */
export function lerRemoto(endereco: string): RepoDoGitHub | null {
  const achado =
    /^(?:https:\/\/(?:[^@/]+@)?|ssh:\/\/git@|git@)github\.com[:/]([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/i.exec(
      endereco.trim()
    )
  return achado ? { dono: achado[1]!, nome: achado[2]! } : null
}

async function repo(pasta: string, remoto = 'origin'): Promise<RepoDoGitHub | null> {
  return lerRemoto(await consultar(pasta, ['remote', 'get-url', remoto]).catch(() => ''))
}

async function exigirRepo(pasta: string): Promise<RepoDoGitHub> {
  const achado = await repo(pasta)
  if (!achado) {
    throw new ErroDoApp('fora-do-github')
  }
  return achado
}

async function gh<T>(caminho: string, metodo = 'GET', corpo?: unknown): Promise<T> {
  if (!acharPrograma('gh')) {
    throw new ErroDoApp('programa-ausente', 'gh')
  }
  const args = ['api', caminho, '--method', metodo, ...(corpo ? ['--input', '-'] : [])]
  try {
    const saida = await rodar('gh', args, {
      ...(corpo ? { entrada: JSON.stringify(corpo) } : {}),
      env: { GH_PROMPT_DISABLED: '1', NO_COLOR: '1' }
    })
    return (saida.trim() ? JSON.parse(saida) : null) as T
  } catch (erro) {
    const detalhe = erro instanceof ErroDoApp ? erro.detalhe : String(erro)
    if (/gh auth login|HTTP 401/.test(detalhe)) {
      throw new ErroDoApp('github-sem-entrar')
    }
    // "gh: Mensagem (HTTP 422)" já diz o motivo.
    throw new ErroDoApp('gh-falhou', detalhe.replace(/^gh: /, '').split('\n')[0])
  }
}

interface RunCru {
  id: number
  name: string
  status: string
  conclusion: string | null
  details_url: string | null
}
interface PRCru {
  number: number
  title: string
  html_url: string
  state: string
  draft: boolean
  merged_at: string | null
  mergeable: boolean | null
  mergeable_state?: string
  head: { sha: string; ref: string }
  base: { ref: string; repo: { full_name: string } }
}
interface ComentarioCru {
  id: number
  body: string
  user: { login: string } | null
  path?: string
  line?: number | null
}

const situacao = ({ status, conclusion }: RunCru): Checagem['situacao'] => {
  if (status !== 'completed') {
    return 'rodando'
  }
  if (conclusion === 'success') {
    return 'passou'
  }
  return conclusion === 'neutral' || conclusion === 'skipped' ? 'pulou' : 'falhou'
}

async function checagens(onde: string, sha: string): Promise<Checagem[]> {
  const [runs, estados] = await Promise.all([
    gh<{ check_runs: RunCru[] }>(`repos/${onde}/commits/${sha}/check-runs?per_page=100`),
    gh<{ statuses: { context: string; state: string; target_url: string | null }[] }>(
      `repos/${onde}/commits/${sha}/status`
    ).catch(() => ({ statuses: [] }))
  ])
  return [
    ...runs.check_runs.map((r) => ({
      nome: r.name,
      situacao: situacao(r),
      endereco: r.details_url,
      // Só trabalhos do GitHub Actions têm registro que dá para ler.
      trabalho: Number(/\/actions\/runs\/\d+\/job\/(\d+)/.exec(r.details_url ?? '')?.[1]) || null
    })),
    ...estados.statuses.map((s): Checagem => ({
      nome: s.context,
      situacao: { success: 'passou' as const, pending: 'rodando' as const }[s.state] ?? 'falhou',
      endereco: s.target_url,
      trabalho: null
    }))
  ]
}

export async function verPR(pasta: string, ramo: string): Promise<PR | null> {
  const origem = await exigirRepo(pasta)
  // Num fork, o PR costuma estar no projeto original.
  const lugares = [origem, await repo(pasta, 'upstream')].filter((r) => r !== null)
  for (const { dono, nome } of lugares) {
    const onde = `${dono}/${nome}`
    const cabeca = encodeURIComponent(`${origem.dono}:${ramo}`)
    const [achado] = await gh<PRCru[]>(
      `repos/${onde}/pulls?head=${cabeca}&state=all&sort=updated&direction=desc&per_page=1`
    )
    if (achado) {
      const [inteiro, checks, gerais, nasLinhas] = await Promise.all([
        gh<PRCru>(`repos/${onde}/pulls/${achado.number}`),
        checagens(onde, achado.head.sha),
        gh<ComentarioCru[]>(`repos/${onde}/issues/${achado.number}/comments?per_page=50`),
        gh<ComentarioCru[]>(`repos/${onde}/pulls/${achado.number}/comments?per_page=50`)
      ])
      return {
        onde,
        numero: inteiro.number,
        titulo: inteiro.title,
        endereco: inteiro.html_url,
        estado: inteiro.merged_at
          ? 'unido'
          : inteiro.state === 'closed'
            ? 'fechado'
            : inteiro.draft
              ? 'rascunho'
              : 'aberto',
        podeUnir: inteiro.mergeable,
        base: inteiro.base.ref,
        checagens: checks,
        comentarios: [...nasLinhas, ...gerais].map(paraComentario)
      }
    }
  }
  return null
}

const paraComentario = (c: ComentarioCru): ComentarioDoPR => ({
  id: c.id,
  autor: c.user?.login ?? '?',
  texto: c.body.slice(0, 8000),
  ...(c.path ? { caminho: c.path, linha: c.line ?? null } : {})
})

export async function criarPR(
  pasta: string,
  ramo: string,
  pedido: { titulo: string; texto: string; base: string; rascunho: boolean }
): Promise<void> {
  const { dono, nome } = await exigirRepo(pasta)
  await gh(`repos/${dono}/${nome}/pulls`, 'POST', {
    title: pedido.titulo,
    body: pedido.texto,
    head: ramo,
    base: pedido.base.replace(/^origin\//, ''),
    draft: pedido.rascunho
  })
}

export async function unirPR(
  pr: { onde: string; numero: number },
  modo: 'squash' | 'merge' | 'rebase'
): Promise<void> {
  await gh(`repos/${pr.onde}/pulls/${pr.numero}/merge`, 'PUT', { merge_method: modo })
}

/** O fim do registro de um trabalho que falhou, sem datas nem cores: é o que interessa ao agente. */
export async function registroDaFalha(onde: string, trabalho: number): Promise<string> {
  const texto = await rodar('gh', ['api', `repos/${onde}/actions/jobs/${trabalho}/logs`], {
    prazo: 60_000
  })
  const linhas = texto
    // oxlint-disable-next-line no-control-regex -- são os códigos de cor do terminal.
    .replace(/\x1b\[[\d;]*m/g, '')
    .split('\n')
    .map((l) => l.replace(/^\uFEFF?\d{4}-\d\d-\d\dT[\d:.]+Z /, '').trimEnd())
  const ultimoErro = linhas.findLastIndex((l) => l.startsWith('##[error]'))
  const fim = ultimoErro < 0 ? linhas.length : ultimoErro + 1
  return linhas
    .slice(Math.max(0, fim - 120), fim)
    .join('\n')
    .slice(-12_000)
}

export async function issues(pasta: string): Promise<IssueDoGitHub[]> {
  const { dono, nome } = await exigirRepo(pasta)
  const lista = await gh<
    {
      number: number
      title: string
      body: string | null
      html_url: string
      pull_request?: object
    }[]
  >(`repos/${dono}/${nome}/issues?state=open&per_page=50`)
  return lista
    .filter((i) => !i.pull_request)
    .map((i) => ({
      numero: i.number,
      titulo: i.title,
      texto: (i.body ?? '').slice(0, 20_000),
      endereco: i.html_url
    }))
}

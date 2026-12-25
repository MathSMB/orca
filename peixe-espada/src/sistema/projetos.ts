import { existsSync, realpathSync, statSync } from 'node:fs'
import { mkdir, rm } from 'node:fs/promises'
import { basename, join } from 'node:path'
import {
  ErroDoApp,
  type Lista,
  type Projeto,
  type RiscoDeApagar,
  type Tarefa
} from '../comum/contrato'
import { novoId } from '../comum/layout'
import { apelido } from '../comum/nomes'
import type { Dados } from './dados'
import { consultar, emFila, git } from './git'
import { registrar } from './registro'

type Linha = Record<string, string | number | null>

export class Projetos {
  constructor(
    private readonly dados: Dados,
    /** Onde ficam as cópias de trabalho das tarefas. */
    private readonly pastaDasTarefas: string
  ) {}

  private linhas(sql: string, ...valores: (string | number)[]): Linha[] {
    return this.dados.banco.prepare(sql).all(...valores) as Linha[]
  }

  lista(): Lista {
    return {
      projetos: this.linhas('SELECT * FROM projetos ORDER BY rowid').map((l) => ({
        id: l.id as string,
        nome: l.nome as string,
        caminho: l.caminho as string,
        git: l.git === 1,
        preparar: l.preparar as string
      })),
      tarefas: this.linhas('SELECT * FROM tarefas ORDER BY principal DESC, criada_em').map((l) => ({
        id: l.id as string,
        projetoId: l.projeto_id as string,
        nome: l.nome as string,
        ramo: l.ramo as string | null,
        base: l.base as string | null,
        caminho: l.caminho as string,
        principal: l.principal === 1,
        fixada: l.fixada === 1,
        criadaEm: l.criada_em as number,
        existe: existsSync(l.caminho as string),
        dormindo: l.dormindo === 1
      }))
    }
  }

  tarefa(id: string): Tarefa {
    const achada = this.lista().tarefas.find((t) => t.id === id)
    if (!achada) {
      throw new ErroDoApp('tarefa-ausente')
    }
    return achada
  }

  /** A pasta da tarefa, já conferida. Todo acesso a arquivo passa por aqui. */
  pasta(tarefaId: string): string {
    const tarefa = this.tarefa(tarefaId)
    if (!tarefa.existe) {
      throw new ErroDoApp('pasta-ausente', tarefa.caminho)
    }
    return tarefa.caminho
  }

  projeto(id: string): Projeto {
    const achado = this.lista().projetos.find((p) => p.id === id)
    if (!achado) {
      throw new ErroDoApp('projeto-ausente')
    }
    return achado
  }

  async adicionar(escolhido: string): Promise<string> {
    if (!existsSync(escolhido) || !statSync(escolhido).isDirectory()) {
      throw new ErroDoApp('pasta-ausente', escolhido)
    }
    let caminho = realpathSync.native(escolhido)
    // Escolher uma subpasta de um repositório adiciona o repositório.
    const raiz = await consultar(caminho, ['rev-parse', '--show-toplevel']).catch((erro) => {
      if (erro instanceof ErroDoApp && /dubious ownership/.test(erro.detalhe)) {
        throw new ErroDoApp('dono-diferente', caminho)
      }
      return null
    })
    if (raiz) {
      caminho = realpathSync.native(raiz.trim())
    }
    const repetido = this.lista().projetos.find((p) => p.caminho === caminho)
    if (repetido) {
      return this.lista().tarefas.find((t) => t.projetoId === repetido.id && t.principal)!.id
    }
    const projetoId = novoId()
    const tarefaId = novoId()
    const nome = basename(caminho) || caminho
    this.dados.banco
      .prepare('INSERT INTO projetos (id, nome, caminho, git) VALUES (?, ?, ?, ?)')
      .run(projetoId, nome, caminho, raiz ? 1 : 0)
    this.dados.banco
      .prepare(
        'INSERT INTO tarefas (id, projeto_id, nome, caminho, principal, criada_em) VALUES (?, ?, ?, ?, 1, ?)'
      )
      .run(tarefaId, projetoId, nome, caminho, Date.now())
    return tarefaId
  }

  async clonar(endereco: string, dentroDe: string): Promise<string> {
    // Endereços como `ext::comando` fazem o Git executar programas.
    if (!/^(https:\/\/|ssh:\/\/|git@[\w.-]+:)/.test(endereco)) {
      throw new ErroDoApp('endereco-invalido', endereco)
    }
    const nome = apelido(basename(endereco.replace(/\/+$/, '')).replace(/\.git$/, ''))
    const destino = this.caminhoLivre(dentroDe, nome)
    await git(dentroDe, ['clone', '--', endereco, destino], {
      prazo: 15 * 60_000,
      env: { GIT_SSH_COMMAND: 'ssh -o BatchMode=yes' }
    })
    return this.adicionar(destino)
  }

  private caminhoLivre(pasta: string, nome: string): string {
    for (let i = 1; ; i++) {
      const caminho = join(pasta, i === 1 ? nome : `${nome}-${i}`)
      if (!existsSync(caminho)) {
        return caminho
      }
    }
  }

  mudarProjeto(id: string, mudanca: { nome?: string; preparar?: string }): void {
    const { nome, preparar } = { ...this.projeto(id), ...mudanca }
    this.dados.banco
      .prepare('UPDATE projetos SET nome = ?, preparar = ? WHERE id = ?')
      .run(nome, preparar, id)
  }

  /** Tira da lista. Nada é apagado do disco. */
  removerProjeto(id: string): void {
    for (const tarefa of this.lista().tarefas.filter((t) => t.projetoId === id)) {
      this.dados.apagar(`layout:${tarefa.id}`)
    }
    this.dados.banco.prepare('DELETE FROM projetos WHERE id = ?').run(id)
  }

  async ramos(id: string): Promise<{ atual: string | null; todos: string[] }> {
    const { caminho, git: temGit } = this.projeto(id)
    if (!temGit) {
      return { atual: null, todos: [] }
    }
    const atual = (await consultar(caminho, ['branch', '--show-current'])).trim() || null
    const nomes = await consultar(caminho, [
      'for-each-ref',
      '--sort=-committerdate',
      '--format=%(refname:short)%09%(symref)',
      'refs/heads',
      'refs/remotes'
    ])
    const todos = nomes
      .split('\n')
      .map((linha) => linha.split('\t'))
      .filter(([nome, apontaPara]) => nome && !apontaPara)
      .map(([nome]) => nome!)
    return { atual, todos }
  }

  criar(projetoId: string, nome: string, base?: string): Promise<string> {
    const projeto = this.projeto(projetoId)
    if (!projeto.git) {
      throw new ErroDoApp('sem-git')
    }
    return emFila(projeto.caminho, async () => {
      const { atual, todos } = await this.ramos(projetoId)
      if (base && !todos.includes(base)) {
        throw new ErroDoApp('base-ausente', base)
      }
      const origem = base ?? atual ?? 'HEAD'
      await consultar(projeto.caminho, ['rev-parse', '--verify', '--quiet', origem]).catch(() => {
        throw new ErroDoApp('sem-commit')
      })
      const pasta = join(this.pastaDasTarefas, apelido(projeto.nome))
      await mkdir(pasta, { recursive: true })
      const usados = new Set(todos.map((r) => r.toLowerCase()))
      const curto = apelido(nome)
      let ramo = curto
      for (let i = 2; usados.has(ramo) || existsSync(join(pasta, ramo)); i++) {
        ramo = `${curto}-${i}`
      }
      const caminho = join(pasta, ramo)
      await git(
        projeto.caminho,
        ['worktree', 'add', '--no-track', '-b', ramo, '--', caminho, origem],
        { prazo: 5 * 60_000 }
      )
      const id = novoId()
      this.dados.banco
        .prepare(
          'INSERT INTO tarefas (id, projeto_id, nome, ramo, base, caminho, criada_em) VALUES (?, ?, ?, ?, ?, ?, ?)'
        )
        .run(id, projetoId, nome, ramo, origem, realpathSync.native(caminho), Date.now())
      return id
    })
  }

  mudarTarefa(id: string, mudanca: { nome?: string; fixada?: boolean }): void {
    const { nome, fixada } = { ...this.tarefa(id), ...mudanca }
    this.dados.banco
      .prepare('UPDATE tarefas SET nome = ?, fixada = ? WHERE id = ?')
      .run(nome, fixada ? 1 : 0, id)
  }

  dormir(id: string, dormindo: boolean): void {
    this.tarefa(id)
    this.dados.banco
      .prepare('UPDATE tarefas SET dormindo = ? WHERE id = ?')
      .run(dormindo ? 1 : 0, id)
  }

  async risco(id: string): Promise<RiscoDeApagar> {
    const tarefa = this.tarefa(id)
    if (tarefa.principal || !tarefa.existe) {
      return { semCommit: 0, commitsProprios: 0 }
    }
    const estado = await consultar(tarefa.caminho, ['status', '--porcelain', '-z', '-uall'])
    const ramo = (await consultar(tarefa.caminho, ['branch', '--show-current'])).trim()
    const proprios = await consultar(tarefa.caminho, [
      'rev-list',
      '--count',
      'HEAD',
      '--not',
      ...(ramo ? [`--exclude=${ramo}`] : []),
      '--branches',
      '--remotes'
    ])
    return {
      semCommit: estado.split('\0').filter((item) => /^.. /.test(item)).length,
      commitsProprios: Number(proprios)
    }
  }

  /** Apaga a cópia de trabalho. A branch só vai junto quando não guarda nada próprio. */
  apagar(id: string): Promise<void> {
    const tarefa = this.tarefa(id)
    if (tarefa.principal) {
      throw new ErroDoApp('tarefa-principal')
    }
    const projeto = this.projeto(tarefa.projetoId)
    return emFila(projeto.caminho, async () => {
      const { commitsProprios } = await this.risco(id)
      if (tarefa.existe) {
        await this.apagarCopia(projeto, tarefa)
      }
      await git(projeto.caminho, ['worktree', 'prune']).catch((e) => registrar('erro', 'prune', e))
      if (tarefa.ramo && tarefa.existe && commitsProprios === 0) {
        await git(projeto.caminho, ['branch', '-D', '--', tarefa.ramo]).catch((e) =>
          registrar('erro', 'apagar-ramo', e)
        )
      }
      this.dados.apagar(`layout:${id}`)
      this.dados.banco.prepare('DELETE FROM tarefas WHERE id = ?').run(id)
    })
  }

  private async apagarCopia(projeto: Projeto, tarefa: Tarefa): Promise<void> {
    // Confirma com o Git que a pasta é mesmo uma cópia de trabalho deste projeto.
    const copias = await consultar(projeto.caminho, ['worktree', 'list', '--porcelain', '-z'])
    const conhecida = copias
      .split('\0')
      .filter((l) => l.startsWith('worktree '))
      .map((l) => l.slice(9))
      .some((c) => existsSync(c) && realpathSync.native(c) === tarefa.caminho)
    if (!conhecida) {
      throw new ErroDoApp('copia-desconhecida', tarefa.caminho)
    }
    for (let tentativa = 1; ; tentativa++) {
      try {
        await git(projeto.caminho, ['worktree', 'remove', '--force', '--', tarefa.caminho], {
          prazo: 5 * 60_000
        })
        break
      } catch (erro) {
        // No Windows, os arquivos ficam presos por um instante depois que o programa fecha.
        if (tentativa === 5) {
          throw erro
        }
        await new Promise((pronto) => setTimeout(pronto, 400 * tentativa))
        if (!existsSync(join(tarefa.caminho, '.git'))) {
          // O Git já soltou a cópia, mas sobrou pasta.
          await rm(tarefa.caminho, { recursive: true, force: true, maxRetries: 5 })
          break
        }
      }
    }
  }
}

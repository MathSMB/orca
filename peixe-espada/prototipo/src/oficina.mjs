import { createHash } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, symlinkSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'
import { rodar } from './agentes.mjs'
import { combinar, fotografar, mudancas } from './camadas.mjs'
import { acharDono, linhasNovas } from './dono.mjs'
import { git, linha } from './git.mjs'

const CORES = ['#ff8a5b', '#4cc9f0', '#b8e15a', '#c792ff', '#ffd166', '#ff6fae', '#5be0b3', '#8fa8ff']
const LIMITE_DA_CONVERSA = 200_000

const apelido = (texto) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28)
    .replace(/-+$/, '') || 'tarefa'

/** Cuida das tarefas (uma worktree por tarefa) e mantém a pasta combinada em dia. */
export class Oficina extends EventEmitter {
  constructor({ repo, agente, dados }) {
    super()
    this.repo = repo
    this.agente = agente
    const marca = createHash('sha256').update(repo).digest('hex').slice(0, 8)
    this.dados = dados ?? join(homedir(), '.peixe-espada', `${basename(repo)}-${marca}`)
    this.combinada = join(this.dados, 'combinada')
    this.tarefas = []
    this.execucoes = new Map()
    this.fotos = new Map()
    this.resultado = { incluidas: [], conflitos: [] }
    this.fila = Promise.resolve()
  }

  /** Uma operação de git por vez: a atualização automática nunca cruza com aceitar ou descartar. */
  emFila(acao) {
    const vez = this.fila.then(acao)
    this.fila = vez.catch(() => {})
    return vez
  }

  async abrir() {
    mkdirSync(join(this.dados, 'tarefas'), { recursive: true })
    mkdirSync(join(this.dados, 'indices'), { recursive: true })
    this.ramoBase = await linha(this.repo, ['symbolic-ref', '--short', 'HEAD'])
    await this.ignorarDependencias()
    this.carregar()
    await git(this.repo, ['worktree', 'prune'])
    if (!existsSync(this.combinada)) {
      await git(this.repo, ['worktree', 'add', '--detach', this.combinada, this.ramoBase])
      this.ligarDependencias(this.combinada)
    }
    await this.atualizar()
    this.relogio = setInterval(() => this.atualizar(), 1000)
  }

  async ignorarDependencias() {
    const comum = await linha(this.repo, ['rev-parse', '--path-format=absolute', '--git-common-dir'])
    const arquivo = join(comum, 'info', 'exclude')
    mkdirSync(join(comum, 'info'), { recursive: true })
    const atual = existsSync(arquivo) ? readFileSync(arquivo, 'utf8') : ''
    // "node_modules/" não casa com link simbólico, e as tarefas usam um link.
    if (!/^node_modules$/m.test(atual)) appendFileSync(arquivo, '\n# peixe-espada\nnode_modules\n')
  }

  ligarDependencias(pasta) {
    const origem = join(this.repo, 'node_modules')
    const destino = join(pasta, 'node_modules')
    if (existsSync(origem) && !existsSync(destino)) symlinkSync(origem, destino, 'junction')
  }

  carregar() {
    const arquivo = join(this.dados, 'estado.json')
    if (!existsSync(arquivo)) return
    this.tarefas = JSON.parse(readFileSync(arquivo, 'utf8')).tarefas.filter((t) => existsSync(t.pasta))
    for (const t of this.tarefas) if (t.estado === 'trabalhando') t.estado = 'parada'
  }

  salvar() {
    const arquivo = join(this.dados, 'estado.json')
    writeFileSync(`${arquivo}.novo`, JSON.stringify({ tarefas: this.tarefas }, null, 2))
    renameSync(`${arquivo}.novo`, arquivo)
  }

  avisar() {
    this.salvar()
    this.emit('estado', this.estado())
  }

  estado() {
    return {
      projeto: basename(this.repo),
      ramoBase: this.ramoBase,
      agente: this.agente.nome,
      pendenciasNaBase: this.pendencias ?? false,
      erro: this.erro ?? null,
      ...this.resultado,
      tarefas: this.tarefas.map(({ conversa, pasta, ramo, ...resto }) => resto)
    }
  }

  achar(id) {
    const tarefa = this.tarefas.find((t) => t.id === id)
    if (!tarefa) throw new Error('Essa tarefa não existe mais.')
    return tarefa
  }

  async criar(pedido, nome) {
    const tarefa = await this.emFila(async () => {
      const titulo = (nome || pedido.split(/\s+/).slice(0, 5).join(' ')).slice(0, 60)
      const raiz = apelido(titulo)
      let id = raiz
      const ocupado = async (x) =>
        (await git(this.repo, ['rev-parse', '-q', '--verify', `refs/heads/peixe/${x}`], { aceitos: [0, 1] })).codigo === 0
      for (let n = 2; await ocupado(id); n++) id = `${raiz}-${n}`
      const pasta = join(this.dados, 'tarefas', id)
      await git(this.repo, ['worktree', 'add', '-b', `peixe/${id}`, pasta, this.ramoBase])
      this.ligarDependencias(pasta)
      const usadas = new Set(this.tarefas.map((t) => t.cor))
      const cor = CORES.find((c) => !usadas.has(c)) ?? CORES[this.tarefas.length % CORES.length]
      const nova = { id, nome: titulo, cor, ligada: true, estado: 'nova', ramo: `peixe/${id}`, pasta, arquivos: [], conversa: [] }
      this.tarefas.push(nova)
      return nova
    })
    this.pedir(tarefa.id, pedido)
    return tarefa.id
  }

  pedir(id, texto) {
    const tarefa = this.achar(id)
    this.anotar(tarefa, 'voce', texto)
    tarefa.espera = [...(tarefa.espera ?? []), texto]
    this.avisar()
    if (!this.execucoes.has(id)) this.trabalhar(tarefa)
  }

  async trabalhar(tarefa) {
    while (tarefa.espera?.length) {
      const texto = tarefa.espera.shift()
      tarefa.estado = 'trabalhando'
      this.anotar(tarefa, 'agente', '')
      const execucao = rodar(this.agente, tarefa.pasta, texto, tarefa.jaTrabalhou === true, (t) => this.completar(tarefa, t))
      this.execucoes.set(tarefa.id, execucao)
      this.avisar()
      const { codigo, sinal } = await execucao.fim
      this.execucoes.delete(tarefa.id)
      if (!this.tarefas.includes(tarefa)) return
      if (codigo === 0) tarefa.jaTrabalhou = true
      tarefa.estado = codigo === 0 ? 'pronta' : sinal ? 'parada' : 'falhou'
      if (codigo !== 0) tarefa.espera = []
      this.avisar()
    }
  }

  parar(id) {
    const tarefa = this.achar(id)
    tarefa.espera = []
    this.execucoes.get(id)?.parar()
  }

  anotar(tarefa, de, texto) {
    tarefa.conversa.push({ de, texto, quando: Date.now() })
    this.emit('conversa', { id: tarefa.id, conversa: tarefa.conversa })
  }

  completar(tarefa, texto) {
    const fala = tarefa.conversa.at(-1)
    fala.texto = (fala.texto + texto).slice(-LIMITE_DA_CONVERSA)
    this.emit('conversa', { id: tarefa.id, conversa: tarefa.conversa })
  }

  ligar(id, ligada) {
    this.achar(id).ligada = ligada
    this.avisar()
    return this.atualizar()
  }

  atualizar() {
    if (this.atualizando) {
      this.repetir = true
      return this.atualizando
    }
    this.atualizando = this.emFila(() => this.recompor())
      .then(() => (this.erro = null))
      .catch((e) => {
        if (this.erro === e.message) return
        this.erro = e.message
        this.avisar()
      })
      .finally(() => {
        this.atualizando = null
        if (this.repetir) {
          this.repetir = false
          return this.atualizar()
        }
      })
    return this.atualizando
  }

  async recompor() {
    const base = await linha(this.repo, ['rev-parse', this.ramoBase])
    const pendencias = (await linha(this.repo, ['status', '--porcelain'])) !== ''
    let mudou = pendencias !== this.pendencias
    this.pendencias = pendencias
    this.base = base
    const camadas = []
    for (const tarefa of this.tarefas) {
      const commit = await fotografar(tarefa.pasta, join(this.dados, 'indices', tarefa.id))
      const chave = `${base}:${commit}`
      if (this.fotos.get(tarefa.id)?.chave !== chave) {
        const { diff, arquivos } = await mudancas(this.repo, base, commit)
        this.fotos.set(tarefa.id, { chave, commit, diff, linhas: linhasNovas(diff) })
        tarefa.arquivos = arquivos
        mudou = true
      }
      if (tarefa.ligada) camadas.push({ id: tarefa.id, commit })
    }
    const receita = [base, ...camadas.map((c) => `${c.id}:${c.commit}`)].join('|')
    if (receita !== this.receita) {
      const { commit, incluidas, conflitos } = await combinar(this.repo, base, camadas)
      // reset só reescreve os arquivos que mudaram, e é isso que o servidor do app percebe.
      await git(this.combinada, ['reset', '-q', '--hard', commit])
      this.receita = receita
      this.resultado = { incluidas, conflitos }
      this.emit('combinada')
      mudou = true
    }
    if (mudou) this.avisar()
  }

  dono(elemento) {
    const visiveis = this.tarefas
      .filter((t) => this.resultado.incluidas.includes(t.id))
      .map((t) => ({ id: t.id, linhas: this.fotos.get(t.id).linhas }))
    return acharDono(this.repo, this.base, visiveis, elemento)
  }

  /** Leva a camada para a base. Só mexe na sua pasta se ela estiver limpa e na branch certa. */
  aceitar(id) {
    const tarefa = this.achar(id)
    if (this.execucoes.has(id)) throw new Error('Espere o agente terminar antes de aceitar.')
    return this.emFila(async () => {
      const ramo = await linha(this.repo, ['symbolic-ref', '--short', '-q', 'HEAD'], { aceitos: [0, 1] })
      if (ramo !== this.ramoBase) throw new Error(`Sua pasta principal saiu da branch ${this.ramoBase}.`)
      if (await linha(this.repo, ['status', '--porcelain'])) {
        throw new Error('Há mudanças não commitadas na sua pasta principal. Guarde ou commite antes de aceitar.')
      }
      await git(tarefa.pasta, ['add', '-A'])
      const { codigo } = await git(tarefa.pasta, ['diff', '--cached', '--quiet'], { aceitos: [0, 1] })
      if (codigo === 1) await git(tarefa.pasta, ['commit', '-q', '-m', tarefa.nome])
      const fusao = await git(this.repo, ['merge', '--no-ff', '-m', `Aceita a camada: ${tarefa.nome}`, tarefa.ramo], { aceitos: [0, 1] })
      if (fusao.codigo !== 0) {
        await git(this.repo, ['merge', '--abort'], { aceitos: [0, 128] })
        throw new Error(`"${tarefa.nome}" conflita com a versão atual. Peça ao agente para atualizar a tarefa.`)
      }
      await this.remover(tarefa)
    }).then(() => this.depoisDeRemover())
  }

  /** Tira a camada do app. A última foto fica em refs/peixe/descartadas, para dar para recuperar. */
  descartar(id) {
    const tarefa = this.achar(id)
    this.parar(id)
    return this.emFila(async () => {
      const foto = await fotografar(tarefa.pasta, join(this.dados, 'indices', tarefa.id))
      await git(this.repo, ['update-ref', `refs/peixe/descartadas/${tarefa.id}-${Date.now()}`, foto])
      await this.remover(tarefa)
    }).then(() => this.depoisDeRemover())
  }

  async remover(tarefa) {
    await git(this.repo, ['worktree', 'remove', '--force', tarefa.pasta])
    await git(this.repo, ['branch', '-D', tarefa.ramo])
    this.tarefas = this.tarefas.filter((t) => t !== tarefa)
    this.fotos.delete(tarefa.id)
  }

  depoisDeRemover() {
    this.avisar()
    return this.atualizar()
  }

  fechar() {
    clearInterval(this.relogio)
    for (const execucao of this.execucoes.values()) execucao.parar()
    this.salvar()
  }
}

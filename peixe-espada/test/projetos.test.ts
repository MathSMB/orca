import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { apelido } from '../src/comum/nomes'
import { Dados } from '../src/sistema/dados'
import { Projetos } from '../src/sistema/projetos'

function preparar() {
  const raiz = mkdtempSync(join(tmpdir(), 'peixe ção-'))
  const repo = join(raiz, 'Minha Loja')
  mkdirSync(repo)
  const git = (...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
      cwd: repo,
      encoding: 'utf8'
    })
  git('init', '-q', '-b', 'main')
  writeFileSync(join(repo, 'a.txt'), 'a\n')
  git('add', '.')
  git('commit', '-q', '-m', 'um')
  const projetos = new Projetos(new Dados(join(raiz, 'dados.db')), join(raiz, 'tarefas'))
  return { raiz, repo, git, projetos }
}

test('nomes servem de pasta e de branch em qualquer sistema', () => {
  expect(apelido('Botão Comprar!')).toBe('botao-comprar')
  expect(apelido('../../etc')).toBe('etc')
  expect(apelido('CON')).toBe('con-1')
  expect(apelido('日本')).toBe('tarefa')
  expect(apelido('-rf')).toBe('rf')
})

test('tarefas criadas ao mesmo tempo com o mesmo nome não se atropelam', async () => {
  const { projetos, repo, git } = preparar()
  await projetos.adicionar(repo)
  const [projeto] = projetos.lista().projetos
  const ids = await Promise.all([1, 2, 3, 4].map(() => projetos.criar(projeto!.id, 'Botão')))
  const tarefas = ids.map((id) => projetos.tarefa(id))
  expect(tarefas.map((t) => t.ramo)).toEqual(['botao', 'botao-2', 'botao-3', 'botao-4'])
  expect(tarefas.every((t) => existsSync(join(t.caminho, 'a.txt')))).toBe(true)
  expect(git('branch', '--list', 'botao*').trim().split('\n')).toHaveLength(4)
})

test('apagar avisa do que se perde e guarda a branch que tem commit próprio', async () => {
  const { projetos, repo, git } = preparar()
  await projetos.adicionar(repo)
  const projetoId = projetos.lista().projetos[0]!.id
  const comCommit = projetos.tarefa(await projetos.criar(projetoId, 'com commit'))
  const vazia = projetos.tarefa(await projetos.criar(projetoId, 'vazia'))
  writeFileSync(join(comCommit.caminho, 'b.txt'), 'b')
  git('-C', comCommit.caminho, 'add', '.')
  git('-C', comCommit.caminho, 'commit', '-q', '-m', 'dois')
  writeFileSync(join(comCommit.caminho, 'solto ã.txt'), 'x')
  expect(await projetos.risco(comCommit.id)).toEqual({ semCommit: 1, commitsProprios: 1 })
  await projetos.apagar(comCommit.id)
  await projetos.apagar(vazia.id)
  expect(existsSync(comCommit.caminho)).toBe(false)
  expect(git('branch', '--format=%(refname:short)').trim().split('\n').sort()).toEqual([
    'com-commit',
    'main'
  ])
  const principal = projetos.lista().tarefas[0]!
  expect(() => projetos.apagar(principal.id)).toThrow('tarefa-principal')
  expect(existsSync(repo)).toBe(true)
})

test('pasta sem Git vira projeto, e endereço que executa comando é recusado', async () => {
  const { projetos, raiz } = preparar()
  const solta = join(raiz, 'solta')
  mkdirSync(solta)
  await projetos.adicionar(solta)
  expect(projetos.lista().projetos[0]).toMatchObject({ nome: 'solta', git: false })
  for (const ruim of ['ext::sh -c "touch x"', '--upload-pack=x', 'file:///etc', '/etc']) {
    await expect(projetos.clonar(ruim, raiz)).rejects.toThrow('endereco-invalido')
  }
})

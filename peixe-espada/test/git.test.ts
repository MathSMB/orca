import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { desenharGrafo, type Commit } from '../src/comum/mudancas'
import * as m from '../src/sistema/mudancas'

function repo() {
  const pasta = mkdtempSync(join(tmpdir(), 'peixe git-'))
  const git = (...args: string[]) => execFileSync('git', args, { cwd: pasta, encoding: 'utf8' })
  git('init', '-q', '-b', 'main')
  git('config', 'user.name', 't')
  git('config', 'user.email', 't@t')
  git('config', 'core.autocrlf', 'false')
  const escrever = (nome: string, texto: string) => writeFileSync(join(pasta, nome), texto)
  return { pasta, git, escrever }
}

test('nomes difíceis passam por todo o caminho: ver, preparar, commitar', async () => {
  const { pasta, git, escrever } = repo()
  // Antes do primeiro commit também precisa funcionar.
  escrever('a b ção.txt', 'um\n')
  escrever('-opcao.txt', 'x')
  escrever('[a]*.txt'.replace(/\*/g, process.platform === 'win32' ? '' : '*'), 'x')
  const antes = await m.estado(pasta)
  expect(antes.mudancas).toHaveLength(3)
  await m.preparar(
    pasta,
    antes.mudancas.map((x) => x.caminho)
  )
  await m.despreparar(pasta, ['-opcao.txt'])
  const meio = await m.estado(pasta)
  expect(meio.preparados).toHaveLength(2)
  expect(meio.mudancas).toEqual([{ caminho: '-opcao.txt', letra: '?' }])
  await m.commitar(pasta, '-primeiro\n\ncom corpo "e aspas"')
  expect(git('log', '-1', '--format=%B').trim()).toBe('-primeiro\n\ncom corpo "e aspas"')

  mkdirSync(join(pasta, 'nova pasta'))
  renameSync(join(pasta, 'a b ção.txt'), join(pasta, 'nova pasta', 'c.txt'))
  git('add', '-A')
  const { preparados } = await m.estado(pasta)
  expect(preparados).toContainEqual({
    caminho: 'nova pasta/c.txt',
    letra: 'R',
    antigo: 'a b ção.txt'
  })
})

test('descartar desfaz só o pedido, e arquivo novo vai para a lixeira', async () => {
  const { pasta, git, escrever } = repo()
  escrever('a.txt', 'a\n')
  escrever('b.txt', 'b\n')
  git('add', '.')
  git('commit', '-qm', 'um')
  escrever('a.txt', 'mudei\n')
  escrever('b.txt', 'mudei\n')
  escrever('novo.txt', 'novo')
  const lixeira: string[] = []
  await m.descartar(pasta, ['a.txt', 'novo.txt'], async (c) => void lixeira.push(c))
  expect(readFileSync(join(pasta, 'a.txt'), 'utf8')).toBe('a\n')
  expect(readFileSync(join(pasta, 'b.txt'), 'utf8')).toBe('mudei\n')
  expect(lixeira).toEqual([join(pasta, 'novo.txt')])
  expect(existsSync(join(pasta, 'novo.txt'))).toBe(true)
})

test('compara com o ponto de separação, e não com a base de agora', async () => {
  const { pasta, git, escrever } = repo()
  escrever('a.txt', '1\n')
  git('add', '.')
  git('commit', '-qm', 'um')
  git('switch', '-qc', 'tarefa')
  escrever('meu.txt', 'x')
  git('add', '.')
  git('commit', '-qm', 'meu')
  git('switch', '-q', 'main')
  escrever('da-main.txt', 'x')
  git('add', '.')
  git('commit', '-qm', 'main andou')
  git('switch', '-q', 'tarefa')
  // Orca #68897: o que é novo na main não pode aparecer como apagado aqui.
  expect(await m.desdeABase(pasta, 'main')).toEqual([{ caminho: 'meu.txt', letra: 'A' }])
  escrever('a.txt', '2\n')
  expect(await m.comparar(pasta, 'a.txt', 'base', 'main')).toEqual({
    tipo: 'texto',
    antes: '1\n',
    depois: '2\n',
    noDisco: true
  })
})

test('conflito aparece, impede o commit e pode ser resolvido ou abortado', async () => {
  const { pasta, git, escrever } = repo()
  const commit = (texto: string) => {
    escrever('a.txt', texto)
    git('add', '.')
    git('commit', '-qm', texto.trim())
  }
  commit('um\n')
  git('switch', '-qc', 'outra')
  commit('deles\n')
  git('switch', '-q', 'main')
  commit('meu\n')
  expect(() => git('merge', 'outra')).toThrow()
  expect(await m.estado(pasta)).toMatchObject({
    emCurso: 'merge',
    conflitos: [{ caminho: 'a.txt', letra: 'U' }]
  })
  await expect(m.commitar(pasta, 'x')).rejects.toThrow('ha-conflitos')
  await m.resolver(pasta, 'a.txt', 'deles')
  expect(readFileSync(join(pasta, 'a.txt'), 'utf8')).toBe('deles\n')
  await m.abortar(pasta)
  expect(readFileSync(join(pasta, 'a.txt'), 'utf8')).toBe('meu\n')
  expect((await m.estado(pasta)).emCurso).toBeNull()
})

test('grafo: cada linha liga o commit aos pais, sem linha solta', () => {
  const c = (hash: string, ...pais: string[]): Commit => ({
    hash,
    pais,
    autor: '',
    quando: 0,
    titulo: '',
    marcas: []
  })
  const commits = [c('m', 'a', 'b'), c('a', 'r'), c('b', 'r'), c('r')]
  expect(desenharGrafo(commits)).toEqual([
    {
      coluna: 0,
      riscos: [
        [0, 0],
        [0, 1]
      ],
      largura: 2
    },
    {
      coluna: 0,
      riscos: [
        [0, 0],
        [1, 1]
      ],
      largura: 2
    },
    {
      coluna: 1,
      riscos: [
        [1, 0],
        [0, 0]
      ],
      largura: 2
    },
    { coluna: 0, riscos: [], largura: 1 }
  ])
})

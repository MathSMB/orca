import { execFileSync } from 'node:child_process'
import { mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { lerRemendo } from '../src/comum/remendo'
import { revisao } from '../src/sistema/mudancas'

test('a revisão lê o que o Git escreve, com nomes e conteúdos traiçoeiros', async () => {
  const pasta = mkdtempSync(join(tmpdir(), 'peixe-'))
  const git = (...args: string[]) => execFileSync('git', args, { cwd: pasta, encoding: 'utf8' })
  const escrever = (nome: string, texto: string | Buffer) => writeFileSync(join(pasta, nome), texto)
  git('init', '-q', '-b', 'main')
  git('config', 'user.name', 't')
  git('config', 'user.email', 't@t')
  git('config', 'core.autocrlf', 'false')
  escrever('a b ção.txt', '-- comentário\nfica\n')
  escrever('sai.txt', 'x\n')
  escrever('velho.txt', 'um\ndois\ntrês\nquatro\n')
  escrever('foto.bin', Buffer.from([0, 1, 2]))
  git('add', '.')
  git('commit', '-qm', 'um')
  // Apagar "-- comentário" gera uma linha "--- comentário", igual a um cabeçalho.
  escrever('a b ção.txt', 'fica\n++ novo\nsem quebra no fim')
  rmSync(join(pasta, 'sai.txt'))
  renameSync(join(pasta, 'velho.txt'), join(pasta, 'novo nome.txt'))
  escrever('foto.bin', Buffer.from([0, 9]))
  git('add', '-A')
  escrever('solto.txt', 'solto\n')

  const arquivos = await revisao(pasta, null)
  const achar = (caminho: string) => arquivos.find((a) => a.caminho === caminho)!
  expect(arquivos.map((a) => a.caminho).sort()).toEqual([
    'a b ção.txt',
    'foto.bin',
    'novo nome.txt',
    'sai.txt',
    'solto.txt'
  ])
  expect(achar('a b ção.txt')).toMatchObject({ mais: 2, menos: 1, situacao: 'mudou' })
  expect(achar('a b ção.txt').trechos).toEqual([
    [
      { tipo: 'menos', antes: 1, depois: null, texto: '-- comentário' },
      { tipo: 'igual', antes: 2, depois: 1, texto: 'fica' },
      { tipo: 'mais', antes: null, depois: 2, texto: '++ novo' },
      { tipo: 'mais', antes: null, depois: 3, texto: 'sem quebra no fim' }
    ]
  ])
  expect(achar('sai.txt')).toMatchObject({ situacao: 'apagado', menos: 1 })
  expect(achar('novo nome.txt')).toMatchObject({ antigo: 'velho.txt', trechos: [] })
  expect(achar('foto.bin').binario).toBe(true)
  expect(achar('solto.txt')).toMatchObject({ situacao: 'novo', mais: 1 })
  expect(lerRemendo('')).toEqual([])
})

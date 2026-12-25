import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  symlinkSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { filtrar } from '../src/comum/fuzzy'
import { gravar, ler, renomear } from '../src/sistema/arquivos'
import { buscar } from '../src/sistema/busca'
import { caminhoSeguro } from '../src/sistema/caminhos'

function pastas() {
  const fora = mkdtempSync(join(tmpdir(), 'peixe-'))
  const raiz = join(fora, 'tarefa')
  mkdirSync(join(raiz, 'src'), { recursive: true })
  writeFileSync(join(fora, 'segredo.txt'), 'segredo')
  return { fora, raiz }
}

test('nada fora da tarefa é alcançado, nem por atalho', () => {
  const { fora, raiz } = pastas()
  expect(caminhoSeguro(raiz, 'src/novo/a.txt')).toBe(join(raiz, 'src', 'novo', 'a.txt'))
  expect(caminhoSeguro(raiz, '..dados/a')).toBe(join(raiz, '..dados', 'a'))
  symlinkSync(fora, join(raiz, 'atalho'), 'junction')
  for (const ruim of [
    '../segredo.txt',
    'src/../../segredo.txt',
    'src\\..\\..\\segredo.txt',
    join(fora, 'segredo.txt'),
    'C:\\Windows\\win.ini',
    'C:win.ini',
    '\\\\servidor\\pasta\\a',
    'atalho/segredo.txt',
    'atalho/pasta/nova.txt',
    '.git/hooks/pre-commit',
    'src/.GIT/config',
    'GIT~1/config',
    'a\0b'
  ]) {
    expect(() => caminhoSeguro(raiz, ruim), ruim).toThrow('fora-da-tarefa')
  }
})

test('gravar recusa se o agente mudou o arquivo, e preserva o conteúdo exato', async () => {
  const { raiz } = pastas()
  const arquivo = join(raiz, 'a.txt')
  const original = '\uFEFFolá\r\nmundo ção\n'
  writeFileSync(arquivo, original)
  const lido = await ler(raiz, 'a.txt')
  if (lido.tipo !== 'texto') {
    throw new Error('devia ser texto')
  }
  const versao = await gravar(raiz, 'a.txt', lido.texto, lido.versao)
  expect(readFileSync(arquivo, 'utf8')).toBe(original)
  writeFileSync(arquivo, 'do agente')
  await expect(gravar(raiz, 'a.txt', 'meu', versao)).rejects.toThrow('mudou-no-disco')
  await expect(gravar(raiz, 'a.txt', 'meu', null)).rejects.toThrow('mudou-no-disco')
  expect(readFileSync(arquivo, 'utf8')).toBe('do agente')
  // Texto antigo do Windows abre, mas só para leitura: gravar trocaria a codificação.
  writeFileSync(arquivo, Buffer.from([0x63, 0xe7, 0xe3, 0x6f]))
  expect(await ler(raiz, 'a.txt')).toMatchObject({ texto: 'cção', somenteLeitura: true })
})

test('renomear não passa por cima de outro arquivo', async () => {
  const { raiz } = pastas()
  writeFileSync(join(raiz, 'a.txt'), 'a')
  writeFileSync(join(raiz, 'b.txt'), 'b')
  await expect(renomear(raiz, 'a.txt', 'b.txt')).rejects.toThrow('ja-existe')
  await renomear(raiz, 'a.txt', 'nova/c.txt')
  expect(existsSync(join(raiz, 'nova', 'c.txt'))).toBe(true)
})

test('busca trata texto como texto e marca o trecho certo com acentos', async () => {
  const { raiz } = pastas()
  writeFileSync(join(raiz, 'src', 'a.txt'), 'nada\nação (custa) $5\n')
  const base = { regex: false, maiusculas: false, palavra: false }
  const { achados } = await buscar(raiz, { ...base, texto: '(CUSTA) $5' })
  expect(achados).toEqual([
    { caminho: 'src/a.txt', linha: 2, coluna: 6, texto: 'ação (custa) $5', trechos: [[5, 15]] }
  ])
  expect((await buscar(raiz, { ...base, texto: '--files' })).achados).toEqual([])
  await expect(buscar(raiz, { ...base, regex: true, texto: '(' })).rejects.toThrow('busca-falhou')
})

test('ir para arquivo acha primeiro o nome, depois o caminho', () => {
  const caminhos = ['src/botao/index.ts', 'docs/lista-de-botoes.md', 'src/Botao.tsx', 'a/b/o.t']
  expect(filtrar(caminhos, 'botao')[0]).toBe('src/Botao.tsx')
  expect(filtrar(caminhos, 'botao index')[0]).toBe('src/botao/index.ts')
  expect(filtrar(caminhos, 'zzz')).toEqual([])
})

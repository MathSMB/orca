import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { agentePersonalizado } from '../src/agentes.mjs'
import { git, linha } from '../src/git.mjs'
import { iniciar } from '../src/iniciar.mjs'
import { acharArquivo } from '../src/previa.mjs'

const raiz = mkdtempSync(join(tmpdir(), 'peixe-teste-'))
after(() => rmSync(raiz, { recursive: true, force: true }))

// O "agente" dos testes executa o pedido como código, dentro da pasta da tarefa.
const agente = agentePersonalizado('teste', process.execPath, ['-e', 'eval(process.argv[1])'])
const escreve = (arquivo, texto) => `require('fs').writeFileSync(${JSON.stringify(arquivo)}, ${JSON.stringify(texto)})`

let n = 0
async function projeto(t) {
  const repo = join(raiz, `p${++n}`, 'app')
  mkdirSync(repo, { recursive: true })
  await git(repo, ['init', '-q', '-b', 'main'])
  await git(repo, ['config', 'user.name', 'T'])
  await git(repo, ['config', 'user.email', 't@example.com'])
  writeFileSync(join(repo, 'a.html'), '<h1>Título</h1>\n\n\n\n\n<p>fim</p>\n')
  await git(repo, ['add', '-A'])
  await git(repo, ['commit', '-q', '-m', 'início'])
  const app = await iniciar({ repo, agente, porta: 0, dados: join(raiz, `p${n}`, 'dados') })
  t.after(() => app.fechar())
  const ler = (nome) => (existsSync(join(app.oficina.combinada, nome)) ? readFileSync(join(app.oficina.combinada, nome), 'utf8') : null)
  const fazer = async (nome, codigo) => {
    const id = await app.oficina.criar(codigo, nome)
    while (['nova', 'trabalhando'].includes(app.oficina.achar(id).estado)) await new Promise((r) => setTimeout(r, 20))
    assert.equal(app.oficina.achar(id).estado, 'pronta', JSON.stringify(app.oficina.achar(id).conversa))
    await app.oficina.atualizar()
    return id
  }
  return { repo, ler, fazer, ...app }
}

test('junta trabalho não commitado e desligar uma camada devolve o app exatamente como era', async (t) => {
  const { ler, fazer, oficina } = await projeto(t)
  const a = await fazer('topo', escreve('a.html', '<h1>Novo</h1>\n\n\n\n\n<p>fim</p>\n'))
  await fazer('rodape', escreve('a.html', '<h1>Título</h1>\n\n\n\n\n<p>rodapé</p>\n'))
  await fazer('arquivo', escreve('novo.txt', 'oi'))
  assert.equal(ler('a.html'), '<h1>Novo</h1>\n\n\n\n\n<p>rodapé</p>\n')
  assert.equal(ler('novo.txt'), 'oi')
  await oficina.ligar(a, false)
  assert.equal(ler('a.html'), '<h1>Título</h1>\n\n\n\n\n<p>rodapé</p>\n')
})

test('camada que conflita fica de fora, diz com quem briga e não derruba as outras', async (t) => {
  const { ler, fazer, oficina } = await projeto(t)
  const x = await fazer('x', escreve('a.html', '<h1>X</h1>\n\n\n\n\n<p>fim</p>\n'))
  const y = await fazer('y', escreve('a.html', '<h1>Y</h1>\n\n\n\n\n<p>fim</p>\n'))
  const z = await fazer('z', escreve('z.txt', 'z'))
  assert.deepEqual(oficina.estado().conflitos, [{ id: y, arquivos: ['a.html'], com: [x] }])
  assert.match(ler('a.html'), /<h1>X<\/h1>/)
  assert.equal(ler('z.txt'), 'z')
  await oficina.ligar(x, false)
  assert.deepEqual(oficina.estado().incluidas, [y, z])
  assert.match(ler('a.html'), /<h1>Y<\/h1>/)
})

test('aceitar leva só aquela camada para a base e se recusa a mexer em pasta suja', async (t) => {
  const { repo, ler, fazer, oficina } = await projeto(t)
  const a = await fazer('a', escreve('aceita.txt', '1'))
  await fazer('b', escreve('outra.txt', '2'))
  writeFileSync(join(repo, 'rascunho.txt'), 'meu trabalho')
  await assert.rejects(oficina.aceitar(a), /não commitadas/)
  assert.equal(readFileSync(join(repo, 'rascunho.txt'), 'utf8'), 'meu trabalho')
  rmSync(join(repo, 'rascunho.txt'))
  await oficina.aceitar(a)
  assert.equal(readFileSync(join(repo, 'aceita.txt'), 'utf8'), '1')
  assert.equal(existsSync(join(repo, 'outra.txt')), false)
  assert.equal(ler('outra.txt'), '2')
  assert.equal(oficina.estado().tarefas.length, 1)
})

test('descartar tira do app e guarda uma cópia recuperável, inclusive do que não foi commitado', async (t) => {
  const { repo, ler, fazer, oficina } = await projeto(t)
  const a = await fazer('a', escreve('perdido.txt', 'importante'))
  await oficina.descartar(a)
  assert.equal(ler('perdido.txt'), null)
  const ref = await linha(repo, ['for-each-ref', '--format=%(refname)', 'refs/peixe/descartadas'])
  assert.equal(await linha(repo, ['show', `${ref}:perdido.txt`]), 'importante')
})

test('acha a camada dona do elemento e não culpa ninguém pelo que já existia', async (t) => {
  const { fazer, oficina } = await projeto(t)
  const a = await fazer('carrinho', escreve('c.html', '<button class="finalizar">Finalizar compra</button>'))
  await fazer('busca', escreve('b.html', '<input placeholder="Buscar na loja">'))
  const botao = [{ tag: 'button', id: '', classes: ['finalizar'], texto: 'Finalizar compra', atributos: {} }]
  const dono = await oficina.dono(botao)
  assert.equal(dono.certeza, 'alta')
  assert.equal(dono.candidatas[0].id, a)
  assert.equal((await oficina.dono([{ tag: 'h1', id: '', classes: [], texto: 'Título', atributos: {} }])).certeza, 'nenhuma')
  await oficina.ligar(a, false)
  assert.equal((await oficina.dono(botao)).certeza, 'nenhuma')
})

test('o painel recusa quem não tem a senha ou chega por outro domínio', async (t) => {
  const { endereco, previa } = await projeto(t)
  assert.equal((await fetch(`${endereco}/api/tarefas`, { method: 'POST', body: '{"pedido":"x"}' })).status, 403)
  const http = await import('node:http')
  const { port } = new URL(endereco)
  const status = await new Promise((ok) => http.get({ port, host: '127.0.0.1', path: '/', headers: { host: 'site-ruim.com' } }, (r) => (r.resume(), ok(r.statusCode))))
  assert.equal(status, 403)
  assert.equal((await fetch(`http://127.0.0.1:${previa.porta}/a.html`)).status, 200)
})

test('a prévia não entrega arquivo de fora da pasta', async () => {
  const pasta = join(raiz, 'site')
  mkdirSync(join(pasta, '.git'), { recursive: true })
  writeFileSync(join(raiz, 'segredo.txt'), 'x')
  writeFileSync(join(pasta, '.git', 'config'), 'x')
  writeFileSync(join(pasta, 'ok.txt'), 'x')
  symlinkSync(join(raiz, 'segredo.txt'), join(pasta, 'atalho.txt'))
  assert.ok(await acharArquivo(pasta, '/ok.txt'))
  for (const fuga of ['/../segredo.txt', '/%2e%2e/segredo.txt', '/atalho.txt', '/.git/config']) {
    assert.equal(await acharArquivo(pasta, fuga), null, fuga)
  }
})

import { cpSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { agentePersonalizado } from '../src/agentes.mjs'
import { git } from '../src/git.mjs'
import { iniciar } from '../src/iniciar.mjs'

const aqui = (nome) => fileURLToPath(new URL(nome, import.meta.url))

export async function abrirDemo({ porta = 4600 } = {}) {
  const pasta = mkdtempSync(join(tmpdir(), 'peixe-demo-'))
  const repo = join(pasta, 'loja-do-mar')
  cpSync(aqui('loja'), repo, { recursive: true })
  await git(repo, ['init', '-q', '-b', 'main'])
  await git(repo, ['config', 'user.name', 'Demo'])
  await git(repo, ['config', 'user.email', 'demo@example.com'])
  await git(repo, ['add', '-A'])
  await git(repo, ['commit', '-q', '-m', 'Loja do Mar'])
  const agente = agentePersonalizado('demonstração (sem IA)', process.execPath, [aqui('agente-demo.mjs')])
  return { repo, ...(await iniciar({ repo, agente, porta, dados: join(pasta, 'dados') })) }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { endereco, oficina } = await abrirDemo()
  await oficina.criar('Cria um carrinho na lateral', 'Carrinho')
  await oficina.criar('Coloca uma busca de produtos', 'Busca')
  await oficina.criar('Anuncia a promoção de verão no topo', 'Promoção de verão')
  console.log(`Demonstração em ${endereco}`)
}

import { existsSync } from 'node:fs'
import { git, linha } from './git.mjs'

// Autor e data fixos: a mesma árvore gera sempre o mesmo commit, e dá para saber se algo mudou.
const IDENTIDADE = {
  GIT_AUTHOR_NAME: 'Peixe-espada',
  GIT_AUTHOR_EMAIL: 'camadas@peixe-espada.local',
  GIT_AUTHOR_DATE: '2000-01-01T00:00:00Z',
  GIT_COMMITTER_NAME: 'Peixe-espada',
  GIT_COMMITTER_EMAIL: 'camadas@peixe-espada.local',
  GIT_COMMITTER_DATE: '2000-01-01T00:00:00Z'
}

/** Fotografa a pasta da tarefa, inclusive o que não foi commitado, sem tocar no índice dela. */
export async function fotografar(pasta, indice) {
  const env = { ...IDENTIDADE, GIT_INDEX_FILE: indice }
  if (!existsSync(indice)) await git(pasta, ['read-tree', 'HEAD'], { env })
  await git(pasta, ['add', '-A'], { env })
  const [arvore, cabeca, arvoreDaCabeca] = await Promise.all([
    linha(pasta, ['write-tree'], { env }),
    linha(pasta, ['rev-parse', 'HEAD']),
    linha(pasta, ['rev-parse', 'HEAD^{tree}'])
  ])
  if (arvore === arvoreDaCabeca) return cabeca
  return linha(pasta, ['commit-tree', arvore, '-p', cabeca, '-m', 'foto da camada'], { env })
}

async function fundir(repo, a, b) {
  const { codigo, saida } = await git(
    repo,
    ['merge-tree', '--write-tree', '--name-only', '--no-messages', '-z', a, b],
    { aceitos: [0, 1] }
  )
  const [arvore, ...arquivos] = saida.split('\0').filter(Boolean)
  return { limpo: codigo === 0, arvore, arquivos: [...new Set(arquivos)] }
}

/**
 * Junta a base com as camadas ligadas, na ordem. Camada que conflita fica de fora,
 * com os arquivos e as camadas com quem ela briga; as outras continuam valendo.
 */
export async function combinar(repo, base, camadas) {
  let atual = base
  const incluidas = []
  const conflitos = []
  for (const camada of camadas) {
    const fusao = await fundir(repo, atual, camada.commit)
    if (fusao.limpo) {
      atual = await linha(
        repo,
        ['commit-tree', fusao.arvore, '-p', atual, '-p', camada.commit, '-m', `camada ${camada.id}`],
        { env: IDENTIDADE }
      )
      incluidas.push(camada)
      continue
    }
    const com = []
    for (const outra of incluidas) {
      if (!(await fundir(repo, outra.commit, camada.commit)).limpo) com.push(outra.id)
    }
    conflitos.push({ id: camada.id, arquivos: fusao.arquivos, com })
  }
  return { commit: atual, incluidas: incluidas.map((c) => c.id), conflitos }
}

/** O que a camada mudou em relação ao ponto em que saiu da base. */
export async function mudancas(repo, base, commit) {
  const origem = await linha(repo, ['merge-base', base, commit])
  const [diff, numeros] = await Promise.all([
    git(repo, ['diff', '--no-color', '--no-ext-diff', origem, commit]),
    git(repo, ['diff', '--numstat', '-z', '--no-renames', origem, commit])
  ])
  const arquivos = numeros.saida
    .split('\0')
    .filter(Boolean)
    .map((item) => {
      const [mais, menos, ...nome] = item.split('\t')
      return { nome: nome.join('\t'), mais: Number(mais) || 0, menos: Number(menos) || 0 }
    })
  return { diff: diff.saida, arquivos }
}

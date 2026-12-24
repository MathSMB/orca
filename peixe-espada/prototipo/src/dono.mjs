import { git } from './git.mjs'

const PESOS = { texto: 10, id: 8, atributo: 6, classe: 4 }
const QUEDA_POR_NIVEL = 0.55

function pistas(elemento) {
  const lista = []
  elemento.slice(0, 6).forEach((no, nivel) => {
    const forca = QUEDA_POR_NIVEL ** nivel
    const juntar = (tipo, valor) => {
      const texto = String(valor ?? '').trim()
      if (texto.length >= 3 && texto.length <= 200) lista.push({ tipo, texto, forca })
    }
    juntar('texto', no.texto)
    juntar('id', no.id)
    for (const classe of no.classes ?? []) juntar('classe', classe)
    for (const valor of Object.values(no.atributos ?? {})) juntar('atributo', valor)
  })
  return lista
}

export const linhasNovas = (diff) =>
  diff
    .split('\n')
    .filter((l) => l.startsWith('+') && !l.startsWith('+++'))
    .map((l) => l.slice(1))
    .join('\n')

/**
 * Descobre qual camada fez o elemento apontado, comparando o que aparece na tela com as
 * linhas que cada camada escreveu. `elemento` vai do alvo do clique até os pais dele.
 * certeza: 'alta' | 'duvida' | 'nenhuma' (nenhuma = já existia na base).
 */
export async function acharDono(repo, base, camadas, elemento) {
  const pontos = new Map(camadas.map((c) => [c.id, 0]))
  for (const pista of pistas(elemento)) {
    const donas = camadas.filter((c) => c.linhas.includes(pista.texto))
    if (donas.length === 0) continue
    const { codigo } = await git(repo, ['grep', '-qF', '-e', pista.texto, base], { aceitos: [0, 1] })
    // Pista que já existia na base diz pouco: a camada pode só ter encostado nela.
    const novidade = codigo === 0 ? 0.35 : 1
    for (const dona of donas) {
      const valor = (PESOS[pista.tipo] * pista.forca * novidade) / donas.length
      pontos.set(dona.id, pontos.get(dona.id) + valor)
    }
  }
  const ordem = [...pontos]
    .filter(([, p]) => p >= 1)
    .sort((a, b) => b[1] - a[1])
    .map(([id, p]) => ({ id, pontos: Math.round(p * 10) / 10 }))
  if (ordem.length === 0) return { certeza: 'nenhuma', candidatas: [] }
  const folga = ordem.length === 1 || ordem[0].pontos >= ordem[1].pontos * 1.5
  return { certeza: folga && ordem[0].pontos >= 2 ? 'alta' : 'duvida', candidatas: ordem }
}

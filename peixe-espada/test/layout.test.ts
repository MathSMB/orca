import { expect, test } from 'vitest'
import {
  abaVisivel,
  abrirAba,
  ativarAba,
  dividir,
  fecharAba,
  grupoComFoco,
  grupos,
  layoutVazio,
  lerLayout,
  moverAba,
  todasAsAbas,
  type Aba,
  type Borda,
  type Layout
} from '../src/comum/layout'

const terminal = (id: string): Aba => ({ tipo: 'terminal', id })
const ids = (l: Layout) => grupos(l.raiz).map((g) => g.abas.map((a) => a.id).join(''))

test('qualquer sequência de operações preserva as abas e deixa a árvore inteira', () => {
  let semente = 7
  const sortear = (ate: number) => {
    semente = (semente * 1103515245 + 12345) % 2147483648
    return semente % ate
  }
  const bordas: Borda[] = ['esquerda', 'direita', 'cima', 'baixo']
  let layout = layoutVazio()
  const vivas = new Set<string>()
  for (let i = 0; i < 3000; i++) {
    const abas = todasAsAbas(layout)
    const alvo = grupos(layout.raiz)[sortear(grupos(layout.raiz).length)]!
    const aba = abas[sortear(Math.max(1, abas.length))]
    const acao = abas.length < 3 ? 0 : sortear(6)
    if (acao <= 1) {
      const nova = terminal(`t${i}`)
      vivas.add(nova.id)
      layout =
        acao === 0 ? abrirAba(layout, nova) : dividir(layout, alvo.id, bordas[sortear(4)]!, nova)
    } else if (acao === 2 || acao === 3) {
      vivas.delete(aba!.id)
      layout = fecharAba(layout, aba!.id)
    } else {
      const destino = acao === 4 ? { indice: sortear(4) } : { borda: bordas[sortear(4)]! }
      layout = moverAba(layout, aba!.id, { grupoId: alvo.id, ...destino })
    }
    const agora = todasAsAbas(layout).map((a) => a.id)
    expect(agora.length).toBe(new Set(agora).size)
    expect(new Set(agora)).toEqual(vivas)
    expect(grupos(layout.raiz).some((g) => g.id === layout.foco)).toBe(true)
    if (vivas.size > 0) {
      expect(grupos(layout.raiz).every((g) => g.abas.length > 0)).toBe(true)
      expect(abaVisivel(grupoComFoco(layout))).toBeDefined()
    }
  }
  expect(lerLayout(JSON.parse(JSON.stringify(layout)))).toEqual(layout)
})

test('reordenar, voltar à última usada e focar o vizinho', () => {
  let l = ['a', 'b', 'c'].reduce((acc, id) => abrirAba(acc, terminal(id)), layoutVazio())
  const g = l.foco
  expect(ids(moverAba(l, 'a', { grupoId: g, indice: 3 }))).toEqual(['bca'])
  expect(ids(moverAba(l, 'c', { grupoId: g, indice: 0 }))).toEqual(['cab'])
  l = ativarAba(ativarAba(l, 'a'), 'c')
  expect(abaVisivel(grupoComFoco(fecharAba(l, 'c')))?.id).toBe('a')
  const tres = dividir(dividir(l, g, 'direita', terminal('d')), g, 'baixo', terminal('e'))
  expect(ids(tres)).toEqual(['abc', 'e', 'd'])
  expect(abaVisivel(grupoComFoco(fecharAba(tres, 'e')))?.id).toBe('d')
})

test('layout guardado estragado começa vazio em vez de quebrar o app', () => {
  for (const ruim of [null, {}, { raiz: { tipo: 'grupo' }, foco: 'x' }, 'texto']) {
    expect(todasAsAbas(lerLayout(ruim))).toEqual([])
  }
})

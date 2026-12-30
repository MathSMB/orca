import { describe, expect, it } from 'vitest'
import { catalogoComNossoNome, comNossoNome } from './marca'

describe('o nome do app nos textos', () => {
  it('troca o nome, mas não o dos serviços que continuam do Orca', () => {
    expect(comNossoNome('Open Orca Settings')).toBe('Open Peixe-espada Settings')
    expect(comNossoNome('ORCA')).toBe('Peixe-espada')
    for (const doOrca of [
      'Orca Relay',
      'Orca Cloud',
      'Orca Mobile',
      'Orca account',
      'conta Orca',
      'orca.yaml',
      '~/.orca'
    ]) {
      expect(comNossoNome(doOrca)).toBe(doOrca)
    }
  })

  it('percorre o catálogo sem mexer nas chaves nem nos espaços de dados', () => {
    expect(catalogoComNossoNome({ Orca: { a: 'Orca {{project}}', n: 2 }, l: ['Orca'] })).toEqual({
      Orca: { a: 'Peixe-espada {{project}}', n: 2 },
      l: ['Peixe-espada']
    })
  })
})

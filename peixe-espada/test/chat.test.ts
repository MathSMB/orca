import { expect, test } from 'vitest'
import { aplicar, conversaVazia, lerMensagem, type Conversa } from '../src/comum/chat'

const conversar = (...mensagens: unknown[]): Conversa =>
  mensagens.reduce<Conversa>((c, m) => lerMensagem(c, m).reduce(aplicar, c), conversaVazia())
const pedaco = (text: string) => ({
  type: 'stream_event',
  event: { type: 'content_block_delta', delta: { type: 'text_delta', text } }
})
const ferramenta = {
  type: 'assistant',
  uuid: 'u1',
  message: { content: [{ type: 'tool_use', id: 'f1', name: 'Edit', input: { file_path: 'a' } }] }
}

test('o texto chega aos poucos e termina uma vez só', () => {
  const meio = conversar(pedaco('Tro'), pedaco('quei'))
  expect(meio).toMatchObject({ parcial: 'Troquei', estado: 'trabalhando', itens: [] })
  const fim = conversar(
    pedaco('Tro'),
    pedaco('quei'),
    { type: 'assistant', uuid: 'u', message: { content: [{ type: 'text', text: 'Troquei.' }] } },
    { type: 'result', subtype: 'success', uuid: 'r', result: 'Troquei.' }
  )
  expect(fim.itens).toEqual([{ tipo: 'texto', id: 'u-0', texto: 'Troquei.' }])
  expect(fim).toMatchObject({ parcial: '', estado: 'pronto' })
})

test('interromper não apaga o que já tinha chegado', () => {
  const c = conversar(pedaco('metade'), {
    type: 'result',
    subtype: 'error_during_execution',
    uuid: 'r'
  })
  expect(c.itens).toEqual([{ tipo: 'texto', id: 'p-r', texto: 'metade' }])
  expect(c.estado).toBe('pronto')
})

test('permissão para tudo até a resposta, e o resultado volta para a ferramenta certa', () => {
  const pedido = {
    type: 'control_request',
    request_id: 'p1',
    request: { subtype: 'can_use_tool', tool_name: 'Edit', input: { file_path: 'a' } }
  }
  expect(conversar(ferramenta, pedido)).toMatchObject({
    estado: 'esperando',
    permissao: { id: 'p1', ferramenta: 'Edit', entrada: { file_path: 'a' }, sugestoes: [] }
  })
  const resultado = {
    type: 'user',
    message: {
      content: [{ type: 'tool_result', tool_use_id: 'f1', content: 'ok', is_error: true }]
    }
  }
  expect(conversar(ferramenta, resultado).itens).toMatchObject([
    { tipo: 'ferramenta', id: 'f1', resultado: 'ok', falhou: true }
  ])
})

test('mensagem desconhecida, de subagente ou quebrada não muda nada', () => {
  for (const m of [
    null,
    'x',
    {},
    { type: 'novidade' },
    { ...ferramenta, parent_tool_use_id: 'z' },
    { type: 'assistant', message: { content: 'texto solto' } },
    { type: 'user', message: { content: '<command-name>/x</command-name>' } }
  ]) {
    expect(conversar(m)).toEqual(conversaVazia())
  }
})

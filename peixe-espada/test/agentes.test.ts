import { expect, test } from 'vitest'
import { lerEntrada, lerGancho, type Situacao } from '../src/comum/agentes'

const depoisDe = (...ganchos: Record<string, unknown>[]) =>
  ganchos.reduce<Situacao>(lerGancho, { agente: 'claude', estado: 'aberto', desde: 0 })
const g = (nome: string, resto = {}) => ({ hook_event_name: nome, session_id: 's-1', ...resto })
const editar = g('PreToolUse', { tool_name: 'Edit', tool_input: { file_path: 'C:\\a\\Botao.tsx' } })

test('o estado do Claude segue os ganchos e nunca inventa', () => {
  expect(depoisDe(g('UserPromptSubmit'), editar)).toMatchObject({
    estado: 'trabalhando',
    fazendo: 'Edit Botao.tsx',
    sessao: 's-1'
  })
  expect(depoisDe(editar, g('PermissionRequest')).estado).toBe('esperando')
  expect(depoisDe(editar, g('PermissionRequest'), g('PostToolUse')).estado).toBe('trabalhando')
  expect(depoisDe(g('PreToolUse', { tool_name: 'AskUserQuestion' })).estado).toBe('esperando')
  expect(depoisDe(editar, g('Stop')).estado).toBe('pronto')
  // O lembrete de inatividade não pode transformar "pronto" em "precisa de você".
  expect(depoisDe(g('Stop'), g('Notification', { notification_type: 'idle_prompt' })).estado).toBe(
    'pronto'
  )
  expect(depoisDe(g('GanchoQueAindaNaoExiste')).estado).toBe('aberto')
  expect(depoisDe({}, { hook_event_name: 42 }).estado).toBe('aberto')
})

test('interromper tira do "trabalhando", e digitar texto não', () => {
  const trabalhando = depoisDe(editar)
  expect(lerEntrada(trabalhando, '\x1b').estado).toBe('aberto')
  expect(lerEntrada(trabalhando, 'oi')).toBe(trabalhando)
  expect(lerEntrada(trabalhando, '\x1b[A')).toBe(trabalhando)
})

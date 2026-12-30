import { describe, expect, it } from 'vitest'
import {
  isAgentSessionUsageLimitFallback,
  isUsageLimitFallbackCurrent,
  nextUsageLimitFallbackAgent,
  usageLimitFallbackNotice,
  type AgentSessionUsageLimitFallback
} from './agent-session-usage-limit-fallback'

const moved: AgentSessionUsageLimitFallback = {
  home: { agent: 'claude', options: { model: 'opus' } },
  homeResetsAt: 1_000,
  from: 'claude',
  to: 'codex',
  movedAt: 10,
  fence: 4,
  tried: ['codex']
}
const next = (over: Partial<Parameters<typeof nextUsageLimitFallbackAgent>[0]>) =>
  nextUsageLimitFallbackAgent({
    order: ['codex', 'antigravity'],
    current: 'claude',
    fallback: undefined,
    now: 500,
    canUse: () => true,
    ...over
  })

describe('usage-limit fallback', () => {
  it('walks the list once, then waits, and prefers home once it has usage', () => {
    expect(next({})).toBe('codex')
    expect(next({ canUse: (agent) => agent !== 'codex' })).toBe('antigravity')
    expect(next({ order: [] })).toBeUndefined()
    expect(next({ current: 'codex', fallback: moved })).toBe('antigravity')
    const last = { ...moved, from: 'codex', to: 'antigravity', tried: ['codex', 'antigravity'] }
    expect(next({ current: 'antigravity', fallback: last })).toBeUndefined()
    expect(next({ current: 'antigravity', fallback: last, now: 1_000 })).toBe('claude')
  })

  it("never treats a person's own switch as Orca's", () => {
    const at = (provider: string, providerSwitchedAtFence?: number, usageLimitFallback = moved) =>
      isUsageLimitFallbackCurrent({ provider, providerSwitchedAtFence, usageLimitFallback })
    expect(at('claude')).toBe(true)
    expect(at('codex', 5)).toBe(true)
    expect(at('claude', 6)).toBe(false)
    expect(at('antigravity', 6)).toBe(false)
    expect(at('claude', 6, { ...moved, backAt: 20 })).toBe(true)
  })

  it('announces a move only once the next agent runs', () => {
    expect(
      usageLimitFallbackNotice({ provider: 'claude', usageLimitFallback: moved })
    ).toBeUndefined()
    expect(
      usageLimitFallbackNotice({
        provider: 'codex',
        providerSwitchedAtFence: 5,
        usageLimitFallback: moved
      })
    ).toEqual({ kind: 'moved', from: 'claude', to: 'codex', at: 10 })
  })

  it('round-trips through saved JSON and refuses a broken one', () => {
    expect(isAgentSessionUsageLimitFallback(JSON.parse(JSON.stringify(moved)))).toBe(true)
    expect(isAgentSessionUsageLimitFallback({ ...moved, home: {} })).toBe(false)
  })
})

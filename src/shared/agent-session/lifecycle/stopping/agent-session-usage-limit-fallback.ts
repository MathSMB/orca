import type { AgentSessionRecord } from '../agent-session-record'
import { isAgentSessionOptions } from '../provider-switch/agent-session-provider-switch'
import { isStructuredAgentId } from '../provider-handles/agent-session-provider-handle-encoding'
import type { StructuredAgentId } from '../provider-handles/agent-session-provider-handle'
import { isRecord } from '../../../validation/record'

export const USAGE_LIMIT_FALLBACK_AGENTS_MAX = 5

/** A chat that a usage limit moved off the agent its person chose. */
export type AgentSessionUsageLimitFallback = {
  /** The agent the person chose, and what it ran with; the chat goes back to it. */
  home: { agent: StructuredAgentId; options?: Record<string, string>; permissionMode?: string }
  /** When `home` has usage again; absent when its limit named no reset. */
  homeResetsAt?: number
  /** The agent whose limit caused the latest move. */
  from: StructuredAgentId
  to: StructuredAgentId
  movedAt: number
  /** The chat's fence before that move; a later switch is told apart by it. */
  fence: number
  /** Agents already used since `home`, so the list is walked once. */
  tried: StructuredAgentId[]
  /** When the chat was set to go back to `home` at its next message. */
  backAt?: number
}

/** What clients show; `at` identifies one piece of news. */
export type AgentSessionUsageLimitFallbackNotice = {
  kind: 'moved' | 'back'
  from: StructuredAgentId
  to: StructuredAgentId
  at: number
}

const isTime = (value: unknown): boolean => typeof value === 'number' && Number.isFinite(value)

export function isAgentSessionUsageLimitFallback(
  value: unknown
): value is AgentSessionUsageLimitFallback {
  return (
    isRecord(value) &&
    isRecord(value.home) &&
    isStructuredAgentId(value.home.agent) &&
    (value.home.options === undefined || isAgentSessionOptions(value.home.options)) &&
    (value.home.permissionMode === undefined || typeof value.home.permissionMode === 'string') &&
    (value.homeResetsAt === undefined || isTime(value.homeResetsAt)) &&
    isStructuredAgentId(value.from) &&
    isStructuredAgentId(value.to) &&
    isTime(value.movedAt) &&
    isTime(value.fence) &&
    Array.isArray(value.tried) &&
    value.tried.every(isStructuredAgentId) &&
    (value.backAt === undefined || isTime(value.backAt))
  )
}

/** Known agents only, first mention kept, so a hand-edited or newer list still reads. */
export function readUsageLimitFallbackAgents(value: unknown): StructuredAgentId[] {
  const agents = Array.isArray(value) ? value.filter(isStructuredAgentId) : []
  return [...new Set(agents)].slice(0, USAGE_LIMIT_FALLBACK_AGENTS_MAX)
}

/** Where a limited chat goes next: home once it has usage again, else the first unused agent. */
export function nextUsageLimitFallbackAgent(input: {
  order: readonly StructuredAgentId[]
  current: StructuredAgentId
  fallback: AgentSessionUsageLimitFallback | undefined
  now: number
  canUse: (agent: StructuredAgentId) => boolean
}): StructuredAgentId | undefined {
  const { order, current, fallback, now, canUse } = input
  const home = fallback?.home.agent
  if (
    home !== undefined &&
    home !== current &&
    fallback?.homeResetsAt !== undefined &&
    fallback.homeResetsAt <= now &&
    canUse(home)
  ) {
    return home
  }
  return order.find(
    (agent) =>
      agent !== current && agent !== home && !fallback?.tried.includes(agent) && canUse(agent)
  )
}

/** False once a person switched agents after the move, so theirs is never undone. */
export function isUsageLimitFallbackCurrent(
  record: Pick<AgentSessionRecord, 'provider' | 'providerSwitchedAtFence' | 'usageLimitFallback'>
): boolean {
  const fallback = record.usageLimitFallback
  if (!fallback) {
    return false
  }
  if (record.provider === fallback.to) {
    return true
  }
  const switchedSince = (record.providerSwitchedAtFence ?? 0) > fallback.fence
  return switchedSince
    ? fallback.backAt !== undefined && record.provider === fallback.home.agent
    : record.provider === fallback.from
}

export function usageLimitFallbackNotice(
  record:
    | Pick<AgentSessionRecord, 'provider' | 'providerSwitchedAtFence' | 'usageLimitFallback'>
    | null
    | undefined
): AgentSessionUsageLimitFallbackNotice | undefined {
  const fallback = record?.usageLimitFallback
  if (!record || !fallback || !isUsageLimitFallbackCurrent(record)) {
    return undefined
  }
  if (fallback.backAt !== undefined) {
    return { kind: 'back', from: fallback.to, to: fallback.home.agent, at: fallback.backAt }
  }
  return record.provider === fallback.to
    ? { kind: 'moved', from: fallback.from, to: fallback.to, at: fallback.movedAt }
    : undefined
}

export function setAgentSessionUsageLimitFallback(
  record: AgentSessionRecord,
  fallback: AgentSessionUsageLimitFallback | null
): AgentSessionRecord {
  const { usageLimitFallback: previous, ...rest } = record
  if (!fallback && !previous) {
    return record
  }
  return { ...rest, ...(fallback ? { usageLimitFallback: fallback } : {}), updatedAt: Date.now() }
}

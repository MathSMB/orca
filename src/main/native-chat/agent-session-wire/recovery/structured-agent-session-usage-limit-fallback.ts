// An ordinary chat goes on with the next agent on a usage limit, and back once its own has usage.
import {
  nextUsageLimitFallbackAgent,
  isUsageLimitFallbackCurrent,
  type AgentSessionUsageLimitFallback
} from '#shared/agent-session/lifecycle/stopping/agent-session-usage-limit-fallback'
import type { StructuredAgentId } from '#shared/agent-session/lifecycle/provider-handles/agent-session-provider-handle'
import type { AgentSessionRecord } from '#shared/agent-session/lifecycle/agent-session-record'
import type { StructuredAgentSessionTargetSelection } from '#shared/agent-session/requests/structured-agent-session-send-mutation'
import { NATIVE_CHAT_USAGE_LIMIT_HANDOFF_MESSAGE } from '#shared/native-chat/transcript/continuation/native-chat-usage-limit-cut'
import { AgentSessionPreDispatchError } from '../operations/structured-agent-session-operation-settlement'
import { RestartContinuationSupersededError } from './structured-agent-session-restart-continuation'
import {
  attemptIdentity,
  type HostUsageLimitCut
} from './structured-agent-session-usage-limit-chain'
import type { UsageLimitColdCuts } from './structured-agent-session-usage-limit-cold-cuts'
import type { UsageLimitContinueDeps } from './structured-agent-session-usage-limit-continue-deps'
import { usageLimitContinueMutation } from './structured-agent-session-usage-limit-continue-message'

/** A provider can lag its own reset by a moment. */
const HOME_RESET_GRACE_MS = 30_000

export type UsageLimitFallbackHost = {
  order: () => readonly StructuredAgentId[]
  /** What a new chat on `agent` would run with: the person's last or saved model. */
  optionsFor: (agent: StructuredAgentId) => Record<string, string> | undefined
  /** Bot chats and workers have owners of their own; only an ordinary chat moves. */
  isOrdinaryChat: (record: AgentSessionRecord) => boolean
  canUse: (record: AgentSessionRecord, agent: StructuredAgentId) => boolean
  save: (id: string, fallback: AgentSessionUsageLimitFallback | null) => Promise<unknown>
  /** Makes the chat's next message run on `target`; false when the chat refuses it. */
  stage: (id: string, target: StructuredAgentSessionTargetSelection) => Promise<boolean>
}

type Attempt = { identity: string; refused: StructuredAgentId[]; sent?: true }

export class UsageLimitFallbackMoves {
  private readonly attempts = new Map<string, Attempt>()

  constructor(
    private readonly deps: UsageLimitContinueDeps & { fallback?: UsageLimitFallbackHost },
    private readonly cold: Pick<UsageLimitColdCuts, 'read'>,
    private readonly continuable: (id: string, cut: HostUsageLimitCut) => boolean
  ) {}

  /** Off costs a limited chat nothing: no list, no extra reads. */
  enabled = (): boolean => (this.deps.fallback?.order().length ?? 0) > 0

  clear = (): void => this.attempts.clear()

  /** True when the chat moved or its move is unsettled, so nothing else may send for `cut`. */
  async move(id: string, cut: HostUsageLimitCut): Promise<boolean> {
    const { deps } = this
    const host = deps.fallback
    const record = deps.host.store.getRecord(id)
    if (!host || !record || cut.signedOut || cut.switchOnly || !host.isOrdinaryChat(record)) {
      return false
    }
    const identity = attemptIdentity(cut)
    const known = this.attempts.get(id)
    const attempt: Attempt = known?.identity === identity ? known : { identity, refused: [] }
    if (attempt.sent) {
      return true
    }
    const saved = isUsageLimitFallbackCurrent(record) ? record.usageLimitFallback : undefined
    // Back on its own agent, the chat starts a new walk through the list.
    const previous = saved?.home.agent === record.provider ? undefined : saved
    const now = deps.now()
    const agent = nextUsageLimitFallbackAgent({
      order: host.order(),
      current: record.provider,
      fallback: previous,
      now,
      canUse: (candidate) => !attempt.refused.includes(candidate) && host.canUse(record, candidate)
    })
    if (!agent || (await deps.distroAsleep?.(id))) {
      return false
    }
    this.attempts.set(id, attempt)
    const home = previous?.home ?? {
      agent: record.provider,
      ...(record.options ? { options: record.options } : {}),
      ...(record.permissionMode ? { permissionMode: record.permissionMode } : {})
    }
    const homeResetsAt = previous ? previous.homeResetsAt : cut.resetsAt
    const goesHome = agent === home.agent
    const options = host.optionsFor(agent)
    const target = goesHome ? home : { agent, ...(options ? { options } : {}) }
    try {
      const mutation = await usageLimitContinueMutation({
        sessionId: id,
        cut,
        at: now,
        expectedRuntimeFence: record.lease.runtimeFence,
        targetSelection: target,
        text: NATIVE_CHAT_USAGE_LIMIT_HANDOFF_MESSAGE
      })
      const result = await deps.send({
        ...mutation,
        beforeRun: async () => {
          const current = await this.cold.read(id)
          if (!current || attemptIdentity(current) !== identity || !this.continuable(id, current)) {
            throw new RestartContinuationSupersededError()
          }
        }
      })
      if (!result.ok) {
        attempt.refused.push(agent)
        return false
      }
      attempt.sent = true
      await host.save(id, {
        home,
        ...(homeResetsAt !== undefined ? { homeResetsAt } : {}),
        from: record.provider,
        to: goesHome ? record.provider : agent,
        movedAt: now,
        fence: record.lease.runtimeFence,
        tried: goesHome ? [] : [...(previous?.tried ?? []), agent],
        ...(goesHome ? { backAt: now } : {})
      })
      deps.publish(id)
      return true
    } catch (error) {
      if (error instanceof RestartContinuationSupersededError) {
        return false
      }
      // Only a failure before dispatch proves the message never left; anything else never resends.
      if (error instanceof AgentSessionPreDispatchError) {
        attempt.refused.push(agent)
      } else {
        attempt.sent = true
      }
      deps.host.logger.warn('moving a usage-limited chat to its next agent failed', {
        scope: 'usage-limit-fallback',
        sessionId: id,
        error
      })
      return attempt.sent === true
    }
  }

  /** Points resting chats back to the agent their person chose, once it has usage again. */
  async returnHome(ids: Iterable<string>): Promise<void> {
    const { deps } = this
    const host = deps.fallback
    if (!host) {
      return
    }
    for (const id of ids) {
      const record = deps.host.store.getRecord(id)
      const fallback = record?.usageLimitFallback
      if (!record || !fallback || fallback.backAt !== undefined) {
        continue
      }
      try {
        if (!isUsageLimitFallbackCurrent(record)) {
          // The person picked an agent since; the chat is theirs again.
          await host.save(id, null)
          continue
        }
        const { homeResetsAt } = fallback
        const now = deps.now()
        if (
          record.provider !== fallback.to ||
          record.stagedTargetSelection ||
          homeResetsAt === undefined ||
          now < homeResetsAt + HOME_RESET_GRACE_MS ||
          deps.agentBusy?.(id)
        ) {
          continue
        }
        if (await host.stage(id, fallback.home)) {
          await host.save(id, { ...fallback, backAt: now })
          deps.publish(id)
        }
      } catch (error) {
        deps.host.logger.warn('returning a chat to its own agent failed', {
          scope: 'usage-limit-fallback',
          sessionId: id,
          error
        })
      }
    }
  }
}

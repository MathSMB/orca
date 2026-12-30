import { isBotGroupMemberSession } from '#shared/bots/groups/bot-group'
import type { StructuredAgentSessionMutationContext } from '../operations/structured-agent-session-mutation-context'
import {
  refuseUnsupportedTargetPick,
  stageTargetOnRecord
} from '../operations/structured-agent-session-target-selection'
import type { UsageLimitFallbackHost } from './structured-agent-session-usage-limit-fallback'

export function usageLimitFallbackHost(
  context: StructuredAgentSessionMutationContext
): UsageLimitFallbackHost | undefined {
  const { deps } = context
  const order = deps.usageLimitAutoContinue?.fallbackAgents
  if (!order) {
    return undefined
  }
  return {
    order,
    optionsFor: (agent) => deps.usageLimitAutoContinue?.fallbackOptions?.(agent),
    isOrdinaryChat: (record) =>
      !isBotGroupMemberSession(record.sessionId) &&
      deps.isBotHome?.(record.location.workspaceId) !== true &&
      deps.hasOpenDispatch?.(record) !== true,
    canUse: (record, agent) => refuseUnsupportedTargetPick(deps, record, agent) === null,
    save: (id, fallback) => deps.store.updateRecord(id, { kind: 'usage-limit-fallback', fallback }),
    stage: (id, target) =>
      context.serialize(id, async () => (await stageTargetOnRecord(context, id, target)).ok)
  }
}

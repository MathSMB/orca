import { toast } from 'sonner'
import type { AgentSessionStatusSummary } from '#shared/agent-session/agent-session-wire'
import { formatAgentTypeLabel } from '#shared/agent-status/presentation/agent-type-label'
import { chatPaneKey } from '#shared/agent-session/view/structured-agent-session-projection'
import {
  notificationExecutionHostForOwner,
  notificationSourceForOwner,
  notificationWorkspaceExecutionHostForOwner
} from '#shared/notifications/notification-source'
import type { RuntimeClientTarget } from '#shared/remote-runtime/host-catalog/runtime-client-target'
import {
  deliverAgentAttentionNotification,
  readAgentAttentionNotificationSound
} from '@/attention/agent-attention-notification-delivery'
import { getNotificationWorkspaceLabels } from '@/attention/notification-workspace-labels'
import { resolveNotificationTabOwner } from '@/attention/notification-subject-owner'
import { isWorktreeNotificationDeliveryMuted } from '@/attention/worktree-notification-mute'
import { translate } from '@/i18n/i18n'
import { readStructuredChatTabName } from '@/runtime/native-chat/naming/structured-chat-tab-name'
import type { StructuredTab } from '@/runtime/native-chat/tab-inventory/structured-agent-session-tabs'
import { useAppStore } from '@/store'

/** News this old was made while no window listened; the chat's own divider tells it. */
const NEWS_MAX_AGE_MS = 2 * 60_000
const TOAST_MS = 10_000

const told = new Set<string>()

function noticeWords(
  notice: NonNullable<AgentSessionStatusSummary['usageLimitFallback']>,
  running: string,
  chat: string
): { title: string; body: string } {
  const values = {
    from: formatAgentTypeLabel(notice.from),
    to: formatAgentTypeLabel(notice.to),
    chat
  }
  if (notice.kind === 'moved') {
    return {
      title: translate(
        'components.native-chat.usageLimitFallback.moved',
        '{{to}} took over',
        values
      ),
      body: translate(
        'components.native-chat.usageLimitFallback.movedBody',
        '{{from}} hit its usage limit in “{{chat}}”.',
        values
      )
    }
  }
  return {
    title: translate('components.native-chat.usageLimitFallback.back', '{{to}} is back', values),
    body:
      running === notice.to
        ? translate(
            'components.native-chat.usageLimitFallback.backWorkingBody',
            'It has usage again and is working in “{{chat}}”.',
            values
          )
        : translate(
            'components.native-chat.usageLimitFallback.backBody',
            'It has usage again. Your next message in “{{chat}}” goes to {{to}}.',
            values
          )
  }
}

/** Tells the person, once, that a usage limit changed which agent works in this chat. */
export function announceUsageLimitFallback(
  tab: StructuredTab,
  target: RuntimeClientTarget,
  summary: AgentSessionStatusSummary | undefined
): void {
  const notice = summary?.usageLimitFallback
  if (!notice || summary.sessionId !== tab.entityId || Date.now() - notice.at > NEWS_MAX_AGE_MS) {
    return
  }
  const key = `usage-limit-fallback:${tab.entityId}:${notice.kind}:${notice.at}`
  if (told.has(key)) {
    return
  }
  told.add(key)
  const state = useAppStore.getState()
  const chat = readStructuredChatTabName(tab, state)
  const words = noticeWords(notice, summary.agent, chat)
  toast.info(words.title, { id: key, description: words.body, duration: TOAST_MS })
  if (document.hasFocus() || isWorktreeNotificationDeliveryMuted(state, tab.worktreeId)) {
    return
  }
  const owner =
    target.kind === 'environment'
      ? { executionHostId: null, runtimeEnvironmentId: target.environmentId }
      : resolveNotificationTabOwner(state, tab)
  const executionHost = notificationExecutionHostForOwner(owner)
  deliverAgentAttentionNotification(
    {
      source: 'agent-switched',
      agentSwitch: words,
      surface: 'agent-session',
      notificationId: key,
      attentionKey: key,
      worktreeId: tab.worktreeId,
      workspaceExecutionHostId: notificationWorkspaceExecutionHostForOwner(owner),
      ...(executionHost ? { executionHost } : {}),
      paneKey: chatPaneKey(tab.entityId),
      ...getNotificationWorkspaceLabels(state, tab.worktreeId, chat),
      notificationSourceId: notificationSourceForOwner(owner, state)
    },
    readAgentAttentionNotificationSound(state.settings ?? {})
  )
}

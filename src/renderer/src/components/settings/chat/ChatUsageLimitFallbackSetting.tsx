import { useMemo } from 'react'
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import {
  readUsageLimitFallbackAgents,
  USAGE_LIMIT_FALLBACK_AGENTS_MAX
} from '#shared/agent-session/lifecycle/stopping/agent-session-usage-limit-fallback'
import { NATIVE_CHAT_AGENTS } from '#shared/agent-launch/permissions/agent-chat-permission-support'
import { formatAgentTypeLabel } from '#shared/agent-status/presentation/agent-type-label'
import type { GlobalSettings } from '#shared/settings/global-settings-types'
import { AgentTypeIcon } from '@/components/agent/icons/agent-type-icon'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useTranslate } from '@/i18n/use-translate'
import { useDetectedAgents } from '@/lib/agent-session/launch/inventory/useDetectedAgents'
import type { SettingsHostScope } from '@/runtime/hosts/selection/settings-host-scope'
import { appStoreActions } from '@/store/actions'
import { SettingsRow } from '../form-controls/SettingsFormControls'
import {
  getHostSettingUnsupportedNote,
  getHostSettingUpdateFailedMessage,
  useHostSetting,
  useSettingsHostLabel
} from '../host-scope/use-host-setting'

/** The agents an ordinary chat goes on with, in order, when its own hits a usage limit. */
export function ChatUsageLimitFallbackSetting({
  settings,
  hostScope,
  label,
  description
}: {
  settings: GlobalSettings
  hostScope: SettingsHostScope
  label: string
  description: string
}): React.JSX.Element {
  const t = useTranslate()
  const host = useSettingsHostLabel(hostScope.target)
  const { setting, readOnly, update } = useHostSetting({
    owner: hostScope.target,
    available: hostScope.available,
    settingKey: 'nativeChatUsageLimitFallbackAgents',
    localSettings: settings,
    updateLocalSettings: appStoreActions.updateSettingsOrThrow,
    updateFailedMessage: getHostSettingUpdateFailedMessage(host, t)
  })
  const environmentId =
    hostScope.target.kind === 'environment' ? hostScope.target.environmentId : null
  const detection = useMemo(
    () =>
      environmentId === null
        ? { kind: 'local' as const }
        : { kind: 'runtime' as const, environmentId },
    [environmentId]
  )
  const { detectedIds } = useDetectedAgents(detection)
  const agents = setting.state === 'ready' ? readUsageLimitFallbackAgents(setting.value) : []
  const unsupported = setting.state === 'unsupported' || readOnly
  const choices = NATIVE_CHAT_AGENTS.filter(
    (agent) => !agents.includes(agent) && detectedIds?.includes(agent)
  )
  const disabled = setting.state !== 'ready' || readOnly
  const swap = (from: number, to: number): void => {
    const next = [...agents]
    next.splice(to, 0, ...next.splice(from, 1))
    void update(next)
  }
  return (
    <div>
      <SettingsRow
        label={label}
        description={unsupported ? getHostSettingUnsupportedNote(host, t) : description}
        control={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={
                  disabled ||
                  choices.length === 0 ||
                  agents.length >= USAGE_LIMIT_FALLBACK_AGENTS_MAX
                }
              >
                <Plus aria-hidden="true" />
                {t('components.settings.nativeChat.usageLimitFallbackAdd', 'Add agent')}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {choices.map((agent) => (
                <DropdownMenuItem key={agent} onSelect={() => void update([...agents, agent])}>
                  <AgentTypeIcon agentType={agent} />
                  {formatAgentTypeLabel(agent)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />
      {agents.length > 0 ? (
        <ol aria-label={label} className="mb-3 divide-y divide-border rounded-md border">
          {agents.map((agent, index) => {
            const name = formatAgentTypeLabel(agent)
            return (
              <li key={agent} className="flex items-center gap-2 py-1 pl-3 pr-1 text-sm">
                <span className="w-4 text-xs tabular-nums text-muted-foreground">{index + 1}</span>
                <AgentTypeIcon agentType={agent} />
                <span className="min-w-0 grow truncate">{name}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  disabled={disabled || index === 0}
                  aria-label={t(
                    'components.settings.nativeChat.usageLimitFallbackUp',
                    'Move {{agent}} up',
                    { agent: name }
                  )}
                  onClick={() => swap(index, index - 1)}
                >
                  <ArrowUp aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  disabled={disabled || index === agents.length - 1}
                  aria-label={t(
                    'components.settings.nativeChat.usageLimitFallbackDown',
                    'Move {{agent}} down',
                    { agent: name }
                  )}
                  onClick={() => swap(index, index + 1)}
                >
                  <ArrowDown aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  disabled={disabled}
                  aria-label={t(
                    'components.settings.nativeChat.usageLimitFallbackRemove',
                    'Remove {{agent}}',
                    { agent: name }
                  )}
                  onClick={() => void update(agents.filter((entry) => entry !== agent))}
                >
                  <X aria-hidden="true" />
                </Button>
              </li>
            )
          })}
        </ol>
      ) : null}
    </div>
  )
}

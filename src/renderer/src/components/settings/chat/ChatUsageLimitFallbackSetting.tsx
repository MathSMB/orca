import { useMemo } from 'react'
import {
  readUsageLimitFallbackAgents,
  USAGE_LIMIT_FALLBACK_AGENTS_MAX
} from '#shared/agent-session/lifecycle/stopping/agent-session-usage-limit-fallback'
import { NATIVE_CHAT_AGENTS } from '#shared/agent-launch/permissions/agent-chat-permission-support'
import { pickTuiAgent } from '#shared/agent-launch/catalog/tui-agent-selection'
import type { GlobalSettings } from '#shared/settings/global-settings-types'
import { useTranslate } from '@/i18n/use-translate'
import { useDetectedAgents } from '@/lib/agent-session/launch/inventory/useDetectedAgents'
import type { SettingsHostScope } from '@/runtime/hosts/selection/settings-host-scope'
import { appStoreActions } from '@/store/actions'
import { AGENT_DEFAULT_SECTION_ID } from '../agents/launch/default-agent-search'
import { SettingsRow } from '../form-controls/SettingsFormControls'
import {
  getHostSettingUnsupportedNote,
  getHostSettingUpdateFailedMessage,
  useHostSetting,
  useSettingsHostLabel
} from '../host-scope/use-host-setting'
import { UsageLimitFallbackPath } from './UsageLimitFallbackPath'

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
  const local = environmentId === null
  const startAgent =
    local && detectedIds
      ? pickTuiAgent(settings.defaultTuiAgent, detectedIds, settings.disabledTuiAgents)
      : null
  const choices = NATIVE_CHAT_AGENTS.filter(
    (agent) => !agents.includes(agent) && detectedIds?.includes(agent)
  )
  return (
    <div>
      <SettingsRow
        label={label}
        description={unsupported ? getHostSettingUnsupportedNote(host, t) : description}
        control={null}
      />
      {unsupported ? null : (
        <UsageLimitFallbackPath
          startAgent={startAgent}
          agents={agents}
          choices={choices}
          max={USAGE_LIMIT_FALLBACK_AGENTS_MAX}
          disabled={setting.state !== 'ready'}
          onChange={(next) => void update(next)}
          onOpenStart={() =>
            appStoreActions.openSettingsTarget({
              pane: 'agents',
              repoId: null,
              sectionId: AGENT_DEFAULT_SECTION_ID
            })
          }
        />
      )}
    </div>
  )
}

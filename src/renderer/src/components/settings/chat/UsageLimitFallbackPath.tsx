import {
  ArrowLeft,
  ArrowRight,
  Clock,
  CornerLeftUp,
  MessageSquare,
  Plus,
  Trash2
} from 'lucide-react'
import { formatAgentTypeLabel } from '#shared/agent-status/presentation/agent-type-label'
import { AgentTypeIcon } from '@/components/agent/icons/agent-type-icon'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useTranslate } from '@/i18n/use-translate'

/** The path a chat takes at a usage limit, one node per agent, read left to right. */
export function UsageLimitFallbackPath({
  startAgent,
  agents,
  choices,
  max,
  disabled,
  onChange,
  onOpenStart
}: {
  /** The agent new chats start on; null when it is not known here. */
  startAgent: string | null
  agents: readonly string[]
  /** Installed agents not on the path yet. */
  choices: readonly string[]
  max: number
  disabled: boolean
  onChange: (agents: string[]) => void
  onOpenStart: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const start = startAgent
    ? formatAgentTypeLabel(startAgent)
    : t('components.settings.nativeChat.usageLimitPathStart', "Chat's agent")
  const takesOver = agents.filter((agent) => agent !== startAgent)
  const replace = (index: number, agent: string): void => onChange(agents.with(index, agent))
  const move = (from: number, to: number): void => {
    const next = [...agents]
    next.splice(to, 0, ...next.splice(from, 1))
    onChange(next)
  }
  return (
    <div className="w-fit max-w-full pb-3">
      <ol
        aria-label={t(
          'components.settings.nativeChat.usageLimitPathLabel',
          'Order agents take over in'
        )}
        className="flex flex-wrap items-start gap-y-3"
      >
        <li className="flex flex-col gap-1">
          <Button type="button" variant="outline" onClick={onOpenStart}>
            {startAgent ? <AgentTypeIcon agentType={startAgent} /> : <MessageSquare />}
            {start}
          </Button>
          <NodeRole>{t('components.settings.nativeChat.usageLimitPathStarts', 'Starts')}</NodeRole>
        </li>
        {agents.map((agent, index) => {
          const position = takesOver.indexOf(agent)
          return (
            <li key={agent} className="flex items-start">
              <Arrow />
              <div className="flex flex-col gap-1">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="outline" disabled={disabled}>
                      <AgentTypeIcon agentType={agent} />
                      {formatAgentTypeLabel(agent)}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    {choices.length > 0 ? (
                      <>
                        <DropdownMenuLabel>
                          {t('components.settings.nativeChat.usageLimitPathReplace', 'Change to')}
                        </DropdownMenuLabel>
                        {choices.map((choice) => (
                          <DropdownMenuItem key={choice} onSelect={() => replace(index, choice)}>
                            <AgentTypeIcon agentType={choice} />
                            {formatAgentTypeLabel(choice)}
                          </DropdownMenuItem>
                        ))}
                        <DropdownMenuSeparator />
                      </>
                    ) : null}
                    <DropdownMenuItem
                      disabled={index === 0}
                      onSelect={() => move(index, index - 1)}
                    >
                      <ArrowLeft aria-hidden="true" />
                      {t('components.settings.nativeChat.usageLimitPathEarlier', 'Move earlier')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={index === agents.length - 1}
                      onSelect={() => move(index, index + 1)}
                    >
                      <ArrowRight aria-hidden="true" />
                      {t('components.settings.nativeChat.usageLimitPathLater', 'Move later')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => onChange(agents.filter((entry) => entry !== agent))}
                    >
                      <Trash2 aria-hidden="true" />
                      {t('components.settings.nativeChat.usageLimitPathRemove', 'Remove')}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <NodeRole>
                  {position === -1
                    ? t('components.settings.nativeChat.usageLimitPathSkipped', 'Skipped')
                    : position === 0
                      ? t('components.settings.nativeChat.usageLimitPathFirst', 'Takes over first')
                      : t('components.settings.nativeChat.usageLimitPathNext', 'Then this')}
                </NodeRole>
              </div>
            </li>
          )
        })}
        {agents.length < max ? (
          <li className="flex items-start">
            <Arrow />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" disabled={disabled || choices.length === 0}>
                  <Plus aria-hidden="true" />
                  {t('components.settings.nativeChat.usageLimitFallbackAdd', 'Add agent')}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {choices.map((choice) => (
                  <DropdownMenuItem key={choice} onSelect={() => onChange([...agents, choice])}>
                    <AgentTypeIcon agentType={choice} />
                    {formatAgentTypeLabel(choice)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
        ) : null}
      </ol>
      <div className="mt-2 space-y-1 pl-3 text-xs text-muted-foreground">
        <p className="flex items-center gap-1.5">
          <Clock className="size-3.5 shrink-0" aria-hidden="true" />
          {takesOver.length > 0
            ? t(
                'components.settings.nativeChat.usageLimitPathEnd',
                'Waits for the reset once all of them reach their limit'
              )
            : t(
                'components.settings.nativeChat.usageLimitPathOff',
                'Off: the chat waits for the reset'
              )}
        </p>
        {takesOver.length > 0 ? (
          <p className="flex items-center gap-1.5">
            <CornerLeftUp className="size-3.5 shrink-0" aria-hidden="true" />
            {t(
              'components.settings.nativeChat.usageLimitPathReturn',
              'Goes back to {{agent}} once it has usage again',
              { agent: start }
            )}
          </p>
        ) : null}
      </div>
    </div>
  )
}

function Arrow(): React.JSX.Element {
  return (
    <span className="mx-2 flex h-9 items-center text-muted-foreground" aria-hidden="true">
      <ArrowRight className="size-4" />
    </span>
  )
}

function NodeRole({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <span className="text-center text-xs text-muted-foreground">{children}</span>
}

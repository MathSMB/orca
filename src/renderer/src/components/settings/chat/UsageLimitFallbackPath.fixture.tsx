import { useState } from 'react'
import { defineFixture } from '../../../component-fixtures/component-fixture'
import { UsageLimitFallbackPath } from './UsageLimitFallbackPath'

const INSTALLED = ['claude', 'codex', 'antigravity', 'opencode']

function Preview({ saved }: { saved: string[] }): React.JSX.Element {
  const [agents, setAgents] = useState(saved)
  return (
    <UsageLimitFallbackPath
      startAgent="claude"
      agents={agents}
      choices={INSTALLED.filter((agent) => agent !== 'claude' && !agents.includes(agent))}
      max={5}
      disabled={false}
      onChange={setAgents}
      onOpenStart={() => {}}
    />
  )
}

export const empty = defineFixture({ width: 680, render: () => <Preview saved={[]} /> })
export const twoAgents = defineFixture({
  width: 680,
  render: () => <Preview saved={['antigravity', 'codex']} />
})
export const narrow = defineFixture({
  width: 340,
  render: () => <Preview saved={['antigravity', 'codex']} />
})
export const menuOpen = defineFixture({
  width: 680,
  render: () => <Preview saved={['antigravity', 'codex']} />,
  interact: (frame) => {
    const node = [...frame.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Antigravity')
    )
    node?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }))
  }
})

import { Tooltip } from 'radix-ui'
import { Toaster } from 'sonner'
import { BarraDeStatus } from './componentes/BarraDeStatus'
import { Marca } from './componentes/Marca'
import { PainelTerminal } from './componentes/PainelTerminal'

export function App() {
  return (
    <Tooltip.Provider delayDuration={500}>
      <div className="flex h-full flex-col">
        <header className="topo flex h-9 shrink-0 items-center gap-2 text-fraco">
          <Marca className="ml-3 w-6 text-texto" />
          Peixe-espada
        </header>
        <main className="mx-2 flex min-h-0 flex-1 overflow-hidden rounded-xl border bg-fundo">
          <PainelTerminal id="principal" />
        </main>
        <BarraDeStatus />
      </div>
      <Toaster theme="system" position="bottom-right" />
    </Tooltip.Provider>
  )
}

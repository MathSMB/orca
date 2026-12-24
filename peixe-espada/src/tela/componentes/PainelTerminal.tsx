import { useEffect, useRef } from 'react'
import { pegarTerminal } from '../lib/terminais'

export function PainelTerminal({ id }: { id: string }) {
  const lugar = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const terminal = pegarTerminal(id)
    terminal.montar(lugar.current!)
    terminal.focar()
    return () => terminal.desmontar()
  }, [id])
  return <div ref={lugar} data-terminal={id} className="min-h-0 flex-1 overflow-hidden" />
}

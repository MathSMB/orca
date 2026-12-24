import { useEffect, useRef } from 'react'
import { app, useLayoutAtivo } from '../estado'
import { abaVisivel, grupoComFoco } from '../../comum/layout'
import { pegarTerminal } from '../lib/terminais'

export function PainelTerminal({ id, tarefaId }: { id: string; tarefaId: string }) {
  const lugar = useRef<HTMLDivElement>(null)
  const layout = useLayoutAtivo()
  const comFoco = !!layout && abaVisivel(grupoComFoco(layout))?.id === id
  useEffect(() => {
    const terminal = pegarTerminal(id, tarefaId)
    terminal.montar(lugar.current!)
    return () => terminal.desmontar()
  }, [id, tarefaId])
  useEffect(() => {
    if (comFoco) {
      pegarTerminal(id, tarefaId).focar()
      // Olhar conta como lido, inclusive ao voltar de outro programa para cá.
      const ler = () => app().marcarNaoLido(id, false)
      ler()
      window.addEventListener('focus', ler)
      return () => window.removeEventListener('focus', ler)
    }
    return undefined
  }, [comFoco, id, tarefaId])
  return (
    <div
      ref={lugar}
      data-terminal={id}
      data-foco={comFoco}
      className="min-h-0 flex-1 overflow-hidden"
    />
  )
}

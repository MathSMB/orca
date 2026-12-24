import type { EstadoDoAgente } from '../../comum/agentes'
import { cx } from './ui'

/** O ponto que resume o estado de um agente. O texto ao lado diz o mesmo por extenso. */
export function Sinal({ estado, className }: { estado: EstadoDoAgente; className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        'size-2 shrink-0 rounded-full',
        estado === 'esperando' && 'bg-espera',
        estado === 'pronto' && 'bg-ok',
        estado === 'aberto' && 'bg-fraco/50',
        estado === 'trabalhando' &&
          'size-2.5 animate-spin border-2 border-texto border-r-transparent [animation-duration:1.4s]',
        className
      )}
    />
  )
}

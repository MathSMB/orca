import { MemoryStick } from 'lucide-react'
import { Popover } from 'radix-ui'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Respostas } from '../../comum/contrato'
import { mostrarErro, useApp } from '../estado'
import { pedir } from '../lib/sistema'
import { classeMenu } from './ui'

/** Mede só quando é aberto: medir o tempo todo gastaria o que se quer economizar. */
export function Recursos({ quantos }: { quantos: number }) {
  const { t, i18n } = useTranslation()
  const tarefas = useApp((e) => e.tarefas)
  const [medido, setMedido] = useState<Respostas['recursos:ler']>()
  const tamanho = (bytes: number) =>
    new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 0 }).format(bytes / 1048576)
  const linha = (nome: string, bytes: number, detalhe = '') => (
    <li key={nome} className="flex h-7 items-center gap-3 px-2">
      <span className="min-w-0 flex-1 truncate">{nome}</span>
      <span className="text-xs text-fraco">{detalhe}</span>
      <span className="w-16 text-right tabular-nums">{tamanho(bytes)} MB</span>
    </li>
  )
  return (
    <Popover.Root
      onOpenChange={(aberto) => {
        if (aberto) {
          setMedido(undefined)
          pedir('recursos:ler').then(setMedido, mostrarErro)
        }
      }}
    >
      <Popover.Trigger className="flex h-5 items-center gap-1.5 rounded px-1.5 hover:bg-passar [&_svg]:size-3.5">
        <MemoryStick />
        {quantos > 0 ? t('agentes', { count: quantos }) : t('recursos')}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className={`${classeMenu} w-80`} collisionPadding={8} sideOffset={4}>
          <p className="px-2 py-1 text-xs text-fraco">{t('recursos')}</p>
          <ul>
            {medido ? (
              <>
                {linha(t('recursos.app'), medido.app)}
                {medido.tarefas.map((r) => {
                  const tarefa = tarefas.find((x) => x.id === r.tarefaId)
                  return linha(
                    tarefa?.nome ?? '?',
                    r.memoria,
                    t('recursos.processos', { count: r.processos })
                  )
                })}
              </>
            ) : (
              <li className="px-2 py-1.5 text-fraco">{t('recursos.medindo')}</li>
            )}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

import type { PR } from '../../comum/contrato'
import { app } from '../estado'
import { pedir } from './sistema'

const lidos = new Map<string, number>()
const INTERVALO = 2 * 60_000

/** Guarda no cartão da tarefa o que se soube do PR. */
export function anotarPR(tarefaId: string, pr: PR | null): void {
  lidos.set(tarefaId, Date.now())
  const tem = (situacao: string) => pr?.checagens.some((c) => c.situacao === situacao)
  app().definirPR(
    tarefaId,
    pr && {
      numero: pr.numero,
      estado: pr.estado,
      situacao: tem('falhou')
        ? 'falhou'
        : tem('rodando')
          ? 'rodando'
          : tem('passou')
            ? 'passou'
            : null
    }
  )
}

/** Ao visitar a tarefa, no máximo a cada dois minutos e em silêncio: o GitHub limita as consultas. */
export async function lerPR(tarefaId: string): Promise<void> {
  const tarefa = app().tarefas.find((x) => x.id === tarefaId)
  if (tarefa && !tarefa.principal && Date.now() - (lidos.get(tarefaId) ?? 0) > INTERVALO) {
    lidos.set(tarefaId, Date.now())
    await pedir('github:pr', { tarefaId }).then(
      (pr) => anotarPR(tarefaId, pr),
      () => {}
    )
  }
}

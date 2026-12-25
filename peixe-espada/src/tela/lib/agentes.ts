import { acharAgente, type EstadoDoAgente, type Situacao } from '../../comum/agentes'
import { abaVisivel, ativarAba, grupoComFoco, todasAsAbas, trocarAba } from '../../comum/layout'
import { app } from '../estado'
import { relerGit } from './git'
import { mandar, ouvir } from './sistema'
import { t } from './textos'

const urgencia: EstadoDoAgente[] = ['esperando', 'trabalhando', 'pronto', 'aberto']

/** A situação que mais importa entre as de uma tarefa. */
export function maisUrgente(situacoes: Situacao[]): Situacao | undefined {
  return situacoes.toSorted(
    (a, b) => urgencia.indexOf(a.estado) - urgencia.indexOf(b.estado) || b.desde - a.desde
  )[0]
}

export const descrever = (s: Situacao): string =>
  t(`agente.${s.estado}`, { agente: acharAgente(s.agente)?.nome ?? s.agente })

const tarefaDoTerminal = (id: string): string | undefined =>
  Object.entries(app().layouts).find(([, l]) => todasAsAbas(l).some((a) => a.id === id))?.[0]

function olhando(tarefaId: string, id: string): boolean {
  const layout = app().layouts[tarefaId]
  return (
    document.hasFocus() &&
    app().ativa === tarefaId &&
    !!layout &&
    abaVisivel(grupoComFoco(layout))?.id === id
  )
}

function aoMudar(id: string, situacao: Situacao | null): void {
  const antes = app().situacoes[id]
  app().definirSituacao(id, situacao)
  const tarefaId = tarefaDoTerminal(id)
  if (tarefaId && tarefaId === app().ativa) {
    relerGit(tarefaId)
  }
  if (!tarefaId) {
    return
  }
  if (!situacao) {
    // O agente saiu e o terminal virou shell; reabrir o app não deve chamá-lo de volta.
    app().mudarLayout(
      (l) =>
        trocarAba(l, id, (a) =>
          a.tipo === 'terminal'
            ? { tipo: 'terminal', id, ...(a.titulo ? { titulo: a.titulo } : {}) }
            : a
        ),
      tarefaId
    )
    return
  }
  if (situacao.sessao && situacao.sessao !== antes?.sessao) {
    const { sessao } = situacao
    app().mudarLayout(
      (l) =>
        trocarAba(l, id, (a) =>
          a.tipo === 'terminal' || a.tipo === 'chat' ? { ...a, sessao } : a
        ),
      tarefaId
    )
  }
  const chamou = situacao.estado === 'esperando' || situacao.estado === 'pronto'
  if (chamou && antes?.estado !== situacao.estado && !olhando(tarefaId, id)) {
    app().marcarNaoLido(id, true)
    const tarefa = app().tarefas.find((x) => x.id === tarefaId)
    mandar('avisar', {
      titulo: tarefa?.nome ?? '',
      texto: descrever(situacao),
      terminalId: id
    })
  }
}

export function mostrarTerminal(id: string): void {
  const tarefaId = tarefaDoTerminal(id)
  if (tarefaId) {
    app().ativar(tarefaId)
    app().mudarLayout((l) => ativarAba(l, id))
  }
}

export function ligarAgentes(): void {
  ouvir('agente:situacao', ({ id, situacao }) => aoMudar(id, situacao))
  ouvir('terminal:mostrar', ({ id }) => mostrarTerminal(id))
}

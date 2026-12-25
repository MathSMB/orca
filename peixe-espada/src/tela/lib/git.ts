import type { EstadoDoGit, Letra } from '../../comum/mudancas'
import { app, mostrarErro, type GitNaTela } from '../estado'
import { pedir } from './sistema'

export const corDaLetra: Record<Letra, string> = {
  M: 'text-espera',
  T: 'text-espera',
  A: 'text-ok',
  '?': 'text-ok',
  R: 'text-link',
  D: 'text-perigo',
  U: 'text-perigo font-semibold'
}

function pintar(estado: EstadoDoGit): GitNaTela['cores'] {
  const cores: Record<string, string> = {}
  for (const { caminho, letra } of [
    ...estado.preparados,
    ...estado.mudancas,
    ...estado.conflitos
  ]) {
    cores[caminho] = corDaLetra[letra]
    // As pastas acima mostram que há algo mudado dentro, mesmo fechadas.
    for (let i = caminho.indexOf('/'); i > 0; i = caminho.indexOf('/', i + 1)) {
      cores[caminho.slice(0, i)] ??= corDaLetra.M
    }
  }
  return cores
}

const pendentes = new Map<string, number>()

export async function lerGit(tarefaId: string): Promise<void> {
  const tarefa = app().tarefas.find((x) => x.id === tarefaId)
  const projeto = app().projetos.find((p) => p.id === tarefa?.projetoId)
  if (!tarefa?.existe || !projeto?.git) {
    return
  }
  const estado = await pedir('git:estado', { tarefaId }).catch(() => null)
  const antes = app().git[tarefaId]
  // Sem novidade, não redesenha nada: isto roda a cada poucos segundos.
  if (estado && JSON.stringify(antes?.estado) !== JSON.stringify(estado)) {
    app().definirGit(tarefaId, { estado, cores: pintar(estado) })
  }
}

/** Junta avisos próximos: um agente gravando dez arquivos pede uma leitura, e não dez. */
export function relerGit(tarefaId: string | null, espera = 250): void {
  if (tarefaId && !pendentes.has(tarefaId)) {
    pendentes.set(
      tarefaId,
      window.setTimeout(() => {
        pendentes.delete(tarefaId)
        void lerGit(tarefaId)
      }, espera)
    )
  }
}

/** Roda uma operação do Git mostrando o erro, e relê o estado de qualquer jeito. */
export async function operar(tarefaId: string, fazer: () => Promise<unknown>): Promise<boolean> {
  try {
    await fazer()
    return true
  } catch (erro) {
    mostrarErro(erro)
    return false
  } finally {
    await lerGit(tarefaId)
  }
}

export function ligarGit(): void {
  window.addEventListener('focus', () => relerGit(app().ativa))
  // Rede de segurança para mudanças em pastas que não estão à vista. Parado, o app não consulta.
  setInterval(() => document.hasFocus() && relerGit(app().ativa, 0), 6000)
}

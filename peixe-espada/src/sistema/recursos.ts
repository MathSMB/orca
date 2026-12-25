import { rodar } from '../base/programas'
import type { Recurso } from '../comum/contrato'

interface Processo {
  pid: number
  pai: number
  memoria: number
}

async function todosOsProcessos(): Promise<Processo[]> {
  if (process.platform === 'win32') {
    const saida = await rodar(
      'powershell',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        'Get-CimInstance Win32_Process | ForEach-Object { "$($_.ProcessId) $($_.ParentProcessId) $($_.WorkingSetSize)" }'
      ],
      { prazo: 15_000 }
    )
    return saida.split(/\r?\n/).map((l) => {
      const [pid = 0, pai = 0, memoria = 0] = l.split(' ').map(Number)
      return { pid, pai, memoria }
    })
  }
  const saida = await rodar('ps', ['-axo', 'pid=,ppid=,rss='])
  return saida.split('\n').map((l) => {
    const [pid = 0, pai = 0, kb = 0] = l.trim().split(/\s+/).map(Number)
    return { pid, pai, memoria: kb * 1024 }
  })
}

/** Soma a memória de cada terminal e de tudo o que nasceu dele, por tarefa. */
export async function medir(terminais: { dono: string | null; pid: number }[]): Promise<Recurso[]> {
  const processos = await todosOsProcessos()
  const filhos = Map.groupBy(processos, (p) => p.pai)
  const porPid = new Map(processos.map((p) => [p.pid, p]))
  const somas = new Map<string, Recurso>()
  for (const { dono, pid } of terminais) {
    const raiz = porPid.get(pid)
    const vistos = new Set<number>()
    const fila = raiz ? [raiz] : []
    for (const p of fila) {
      if (!vistos.has(p.pid)) {
        vistos.add(p.pid)
        fila.push(...(filhos.get(p.pid) ?? []))
      }
    }
    if (dono) {
      const soma = somas.get(dono) ?? { tarefaId: dono, memoria: 0, processos: 0 }
      soma.memoria += fila.reduce((total, p) => total + p.memoria, 0)
      soma.processos += vistos.size
      somas.set(dono, soma)
    }
  }
  return [...somas.values()].toSorted((a, b) => b.memoria - a.memoria)
}

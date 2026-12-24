import { spawn } from 'node:child_process'

/** Traduz a saída JSON do Claude Code em linhas legíveis. */
function leitorDoClaude(escrever) {
  let resto = ''
  return (pedaco) => {
    resto += pedaco
    const linhas = resto.split('\n')
    resto = linhas.pop()
    for (const texto of linhas) {
      if (!texto.trim()) continue
      let evento
      try {
        evento = JSON.parse(texto)
      } catch {
        escrever(`${texto}\n`)
        continue
      }
      if (evento.type === 'assistant') {
        for (const parte of evento.message?.content ?? []) {
          if (parte.type === 'text') escrever(`${parte.text}\n`)
          if (parte.type === 'tool_use') {
            const alvo = parte.input?.file_path ?? parte.input?.command ?? parte.input?.pattern ?? ''
            escrever(`→ ${parte.name} ${String(alvo).split('/').slice(-2).join('/')}\n`)
          }
        }
      }
      if (evento.type === 'result' && evento.is_error) escrever(`${evento.result ?? 'O agente falhou.'}\n`)
    }
  }
}

const textoPuro = (escrever) => (pedaco) => escrever(pedaco)

export const AGENTES = {
  claude: {
    nome: 'Claude Code',
    comando: (pedido, continua) => [
      'claude',
      ['-p', ...(continua ? ['--continue'] : []), '--permission-mode', 'acceptEdits', '--output-format', 'stream-json', '--verbose', '--', pedido]
    ],
    leitor: leitorDoClaude
  },
  codex: {
    nome: 'Codex',
    comando: (pedido, continua) => [
      'codex',
      continua ? ['exec', 'resume', '--last', '--', pedido] : ['exec', '--full-auto', '--', pedido]
    ],
    leitor: textoPuro
  }
}

/** Agente próprio: um executável que recebe o pedido como último argumento. */
export const agentePersonalizado = (nome, executavel, args = []) => ({
  nome,
  comando: (pedido) => [executavel, [...args, pedido]],
  leitor: textoPuro
})

/** Roda o agente sem shell: o pedido nunca é interpretado como comando. */
export function rodar(agente, pasta, pedido, continua, escrever) {
  const [executavel, args] = agente.comando(pedido, continua)
  const { CLAUDECODE: _, ...env } = process.env
  const processo = spawn(executavel, args, {
    cwd: pasta,
    env,
    detached: process.platform !== 'win32',
    stdio: ['ignore', 'pipe', 'pipe']
  })
  processo.stdout.setEncoding('utf8').on('data', agente.leitor(escrever))
  processo.stderr.setEncoding('utf8').on('data', (t) => escrever(t))
  const fim = new Promise((resolve) => {
    processo.on('error', (e) => {
      escrever(e.code === 'ENOENT' ? `Não achei "${executavel}" nesta máquina.\n` : `${e.message}\n`)
      resolve({ codigo: -1 })
    })
    processo.on('close', (codigo, sinal) => resolve({ codigo, sinal }))
  })
  return { fim, parar: () => encerrar(processo) }
}

/** Encerra o processo e os filhos dele. */
export function encerrar(processo) {
  if (!processo.pid || processo.exitCode !== null) return
  try {
    if (process.platform === 'win32') spawn('taskkill', ['/pid', String(processo.pid), '/t', '/f'])
    else process.kill(-processo.pid, 'SIGTERM')
  } catch {
    processo.kill()
  }
}

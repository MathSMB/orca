import { open, readdir, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Conversa } from '../comum/contrato'

/** O começo do arquivo basta: a primeira mensagem do usuário vira o título. */
async function titulo(arquivo: string): Promise<string> {
  const aberto = await open(arquivo, 'r')
  try {
    const { buffer, bytesRead } = await aberto.read(Buffer.alloc(128 * 1024), 0, 128 * 1024, 0)
    for (const linha of buffer.toString('utf8', 0, bytesRead).split('\n')) {
      try {
        const item = JSON.parse(linha) as {
          type?: string
          isMeta?: boolean
          message?: { content?: string | { type: string; text?: string }[] }
        }
        const conteudo = item.message?.content
        const texto =
          typeof conteudo === 'string' ? conteudo : conteudo?.find((c) => c.type === 'text')?.text
        // Mensagens que começam com uma marca são do próprio Claude Code.
        if (item.type === 'user' && !item.isMeta && texto && !texto.startsWith('<')) {
          return texto.trim().split('\n')[0]!.slice(0, 120)
        }
      } catch {
        // Linha cortada pelo limite de leitura.
      }
    }
    return ''
  } finally {
    await aberto.close()
  }
}

export async function conversasDoClaude(pasta: string): Promise<Conversa[]> {
  const base = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude')
  const lugar = join(base, 'projects', pasta.replace(/[^a-zA-Z0-9]/g, '-'))
  const nomes = await readdir(lugar).catch(() => [] as string[])
  const conversas = await Promise.all(
    nomes
      .filter((nome) => /^[\w-]{8,64}\.jsonl$/.test(nome))
      .map(async (nome) => {
        const arquivo = join(lugar, nome)
        return { id: nome.slice(0, -6), arquivo, quando: (await stat(arquivo)).mtimeMs }
      })
  )
  const recentes = conversas.toSorted((a, b) => b.quando - a.quando).slice(0, 15)
  const lidas = await Promise.all(
    recentes.map(async ({ id, arquivo, quando }) => ({ id, quando, titulo: await titulo(arquivo) }))
  )
  return lidas.filter((c) => c.titulo)
}

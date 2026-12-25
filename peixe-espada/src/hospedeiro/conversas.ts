import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import {
  aplicar,
  conversaVazia,
  lerMensagem,
  type Conversa,
  type Modo,
  type MudancaNoChat
} from '../comum/chat'
import { ErroDoApp } from '../comum/contrato'
import { novoId } from '../comum/layout'
import { comandoDoClaude, type Agentes } from './agentes'

export interface AbrirChat {
  id: string
  dono: string
  pasta: string
  sessao?: string | undefined
  modelo?: string | undefined
  modo?: Modo | undefined
}

export interface RespostaDePermissao {
  pedidoId: string
  permitir: boolean
  /** Liberar também o que o Claude sugeriu, até o fim da conversa. */
  sempre?: boolean | undefined
  /** Para perguntas: a resposta escolhida em cada uma. */
  respostas?: Record<string, string> | undefined
  motivo?: string | undefined
}

interface Viva {
  dono: string
  processo: ChildProcessWithoutNullStreams
  conversa: Conversa
  encerrando: boolean
}

const PAUSA_DO_TEXTO = 40

/** Conversas com o Claude Code pelo modo de mensagens dele, sem terminal. */
export class Conversas {
  private readonly vivas = new Map<string, Viva>()
  private readonly textoPendente = new Map<string, NodeJS.Timeout>()

  constructor(
    private readonly agentes: Agentes,
    private readonly aoMudar: (id: string, mudancas: MudancaNoChat[]) => void
  ) {}

  async abrir(pedido: AbrirChat): Promise<Conversa> {
    const existente = this.vivas.get(pedido.id)
    if (existente) {
      return existente.conversa
    }
    const sessao = pedido.sessao && /^[\w-]{8,64}$/.test(pedido.sessao) ? pedido.sessao : undefined
    const args = [
      '-p',
      '--input-format',
      'stream-json',
      '--output-format',
      'stream-json',
      '--verbose',
      '--include-partial-messages',
      '--permission-prompt-tool',
      'stdio',
      '--permission-mode',
      pedido.modo ?? 'default',
      ...(pedido.modelo && /^[\w.[\]-]+$/.test(pedido.modelo) ? ['--model', pedido.modelo] : []),
      ...(sessao ? ['--resume', sessao] : [])
    ]
    const { programa, args: finais, literal } = comandoDoClaude(args)
    const { ELECTRON_RUN_AS_NODE: _, ...env } = process.env
    const processo = spawn(programa, finais, {
      cwd: pedido.pasta,
      env,
      windowsHide: true,
      windowsVerbatimArguments: literal
    })
    const viva: Viva = {
      dono: pedido.dono,
      processo,
      conversa: { ...conversaVazia(sessao ?? null), modo: pedido.modo ?? 'default' },
      encerrando: false
    }
    this.vivas.set(pedido.id, viva)
    this.agentes.abriu(pedido.id, 'claude', sessao)
    if (sessao) {
      viva.conversa = await lerAntiga(pedido.pasta, viva.conversa)
    }
    let erros = ''
    processo.stderr.on('data', (d: Buffer) => (erros = (erros + d.toString()).slice(-2000)))
    processo.stdin.on('error', () => {})
    createInterface({ input: processo.stdout }).on('line', (linha) => {
      try {
        this.receber(pedido.id, viva, JSON.parse(linha))
      } catch {
        // O perfil do shell pode imprimir algo antes; só JSON interessa.
      }
    })
    processo.on('error', (erro) => (erros = erro.message))
    processo.on('close', () => {
      this.vivas.delete(pedido.id)
      this.agentes.saiu(pedido.id)
      if (!viva.encerrando) {
        const texto = erros.trim() || 'O Claude encerrou a conversa.'
        this.aoMudar(pedido.id, [
          { item: { tipo: 'aviso', id: novoId(), texto } },
          { resumo: { estado: 'aberto', parcial: '', permissao: null } }
        ])
      }
    })
    this.mandar(viva, {
      type: 'control_request',
      request_id: novoId(),
      request: { subtype: 'initialize' }
    })
    return viva.conversa
  }

  private mandar(viva: Viva, mensagem: unknown): void {
    viva.processo.stdin.write(`${JSON.stringify(mensagem)}\n`)
  }

  private receber(id: string, viva: Viva, crua: unknown): void {
    this.mudar(id, viva, lerMensagem(viva.conversa, crua))
  }

  private mudar(id: string, viva: Viva, mudancas: MudancaNoChat[]): void {
    const antes = viva.conversa
    viva.conversa = mudancas.reduce(aplicar, antes)
    const { estado, sessao, parcial } = viva.conversa
    if (estado !== antes.estado || sessao !== antes.sessao) {
      this.agentes.informar(id, estado, sessao)
    }
    // O texto chega em pedacinhos; a tela não precisa redesenhar a cada um.
    const soTexto = mudancas.every((m) => 'resumo' in m && 'parcial' in m.resumo)
    if (soTexto && parcial && estado === antes.estado) {
      if (!this.textoPendente.has(id)) {
        this.textoPendente.set(
          id,
          setTimeout(() => {
            this.textoPendente.delete(id)
            this.aoMudar(id, [{ resumo: { parcial: viva.conversa.parcial } }])
          }, PAUSA_DO_TEXTO)
        )
      }
    } else if (mudancas.length > 0) {
      clearTimeout(this.textoPendente.get(id))
      this.textoPendente.delete(id)
      this.aoMudar(id, mudancas)
    }
  }

  private pegar(id: string): Viva {
    const viva = this.vivas.get(id)
    if (!viva) {
      throw new ErroDoApp('chat-fechado')
    }
    return viva
  }

  enviar(id: string, texto: string): void {
    const viva = this.pegar(id)
    this.mudar(id, viva, [
      { item: { tipo: 'usuario', id: novoId(), texto } },
      { resumo: { estado: 'trabalhando' } }
    ])
    this.mandar(viva, {
      type: 'user',
      message: { role: 'user', content: [{ type: 'text', text: texto }] }
    })
  }

  responder(id: string, r: RespostaDePermissao): void {
    const viva = this.pegar(id)
    const { permissao } = viva.conversa
    if (permissao?.id !== r.pedidoId) {
      return
    }
    const resposta = r.permitir
      ? {
          behavior: 'allow',
          updatedInput: r.respostas
            ? { ...permissao.entrada, answers: r.respostas }
            : permissao.entrada,
          ...(r.sempre ? { updatedPermissions: permissao.sugestoes } : {})
        }
      : { behavior: 'deny', message: r.motivo || 'O usuário não permitiu.' }
    this.mandar(viva, {
      type: 'control_response',
      response: { subtype: 'success', request_id: permissao.id, response: resposta }
    })
    this.mudar(id, viva, [{ resumo: { permissao: null, estado: 'trabalhando' } }])
  }

  private controlar(id: string, pedido: Record<string, unknown>): Viva {
    const viva = this.pegar(id)
    this.mandar(viva, { type: 'control_request', request_id: novoId(), request: pedido })
    return viva
  }

  interromper(id: string): void {
    this.controlar(id, { subtype: 'interrupt' })
  }

  mudarModo(id: string, modo: Modo): void {
    const viva = this.controlar(id, { subtype: 'set_permission_mode', mode: modo })
    this.mudar(id, viva, [{ resumo: { modo } }])
  }

  mudarModelo(id: string, modelo: string): void {
    const viva = this.controlar(id, { subtype: 'set_model', model: modelo })
    this.mudar(id, viva, [{ resumo: { modelo } }])
  }

  abertas(dono?: string): string[] {
    return [...this.vivas].filter(([, v]) => !dono || v.dono === dono).map(([id]) => id)
  }

  ocupadas(dono?: string): string[] {
    return this.abertas(dono).filter((id) =>
      ['trabalhando', 'esperando'].includes(this.vivas.get(id)!.conversa.estado)
    )
  }

  processos(): { id: string; dono: string; pid: number }[] {
    return [...this.vivas].flatMap(([id, v]) =>
      v.processo.pid ? [{ id, dono: v.dono, pid: v.processo.pid }] : []
    )
  }

  async encerrar(ids: string[]): Promise<void> {
    await Promise.all(
      ids.map(async (id) => {
        const viva = this.vivas.get(id)
        if (viva) {
          viva.encerrando = true
          const fim = new Promise((pronto) => viva.processo.once('close', pronto))
          // Fechar a entrada deixa o Claude terminar de gravar a conversa.
          viva.processo.stdin.end()
          const prazo = setTimeout(() => viva.processo.kill(), 2000)
          await fim
          clearTimeout(prazo)
        }
      })
    )
  }
}

export const pastaDasConversas = (pasta: string): string =>
  join(
    process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude'),
    'projects',
    pasta.replace(/[^a-zA-Z0-9]/g, '-')
  )

/** Ao retomar, o Claude lembra de tudo mas não repete na tela; o arquivo da conversa tem o texto. */
async function lerAntiga(pasta: string, vazia: Conversa): Promise<Conversa> {
  const arquivo = join(pastaDasConversas(pasta), `${vazia.sessao}.jsonl`)
  const linhas = await readFile(arquivo, 'utf8').catch(() => '')
  let conversa = vazia
  for (const linha of linhas.split('\n')) {
    try {
      const m = JSON.parse(linha) as { type?: string }
      if (m.type === 'user' || m.type === 'assistant') {
        conversa = lerMensagem(conversa, m).reduce(aplicar, conversa)
      }
    } catch {
      // Última linha incompleta, ou formato que não conhecemos.
    }
  }
  return { ...conversa, estado: 'aberto', parcial: '', itens: conversa.itens.slice(-2000) }
}

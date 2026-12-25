import { app } from 'electron'
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { connect, type Socket } from 'node:net'
import { join } from 'node:path'
import type { Situacao } from '../comum/agentes'
import { ErroDoApp } from '../comum/contrato'
import {
  ligarMensagens,
  VERSAO_DO_PROTOCOLO,
  type Endereco,
  type Mensagem,
  type Noticias,
  type Servicos
} from '../hospedeiro/protocolo'
import { registrar } from './registro'

/** Aberto por um terminal de desenvolvimento ou por um teste, que esperam o app soltar a saída. */
const abertoPorFerramenta = (): boolean =>
  !app.isPackaged || app.commandLine.hasSwitch('remote-debugging-port')

function semHeranca(args: string[]): string[] {
  if (process.platform !== 'win32') {
    return existsSync('/bin/bash') ? [...SEM_HERANCA, ...args] : args
  }
  if (!abertoPorFerramenta()) {
    return args
  }
  // No Windows, só abrir pelo sistema evita a herança; custa meio segundo, então é só neste caso.
  const [programa, ...resto] = args.map((a) => a.replaceAll("'", "''"))
  const lista = resto.map((a) => `"${a}"`).join(' ')
  return [
    `${process.env.SystemRoot ?? 'C:\\Windows'}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`,
    '-NoProfile',
    '-NonInteractive',
    '-Command',
    `Start-Process -WindowStyle Hidden -FilePath '${programa}' -ArgumentList '${lista}'`
  ]
}

/**
 * No Linux e no Mac, o processo novo herdaria os arquivos e canais abertos do Electron, e o
 * manteria "preso" para quem o iniciou. O bash fecha tudo e dá lugar ao programa.
 */
const SEM_HERANCA = [
  '/bin/bash',
  '--noprofile',
  '--norc',
  '-c',
  'for f in /dev/fd/*; do n=${f##*/}; [ "$n" -gt 2 ] 2>/dev/null && eval "exec $n>&-"; done; exec "$0" "$@"'
]

type Espera = { pronto: (valor: unknown) => void; falhou: (erro: Error) => void }
interface Ligacao {
  enviar: (m: Mensagem) => void
  soquete: Socket
  situacoes: Record<string, Situacao>
}

/** O lado do app na conversa com o processo dos terminais. Se ele cair, o próximo pedido cria outro. */
export class Hospedeiro {
  private ligacao: Promise<Ligacao> | null = null
  private readonly esperas = new Map<number, Espera>()
  private proximo = 1

  constructor(
    private readonly pasta: string,
    private readonly aoSaber: <N extends keyof Noticias>(noticia: N, dados: Noticias[N]) => void,
    private readonly aoCair: () => void
  ) {}

  async pedir<S extends keyof Servicos>(
    servico: S,
    dados: Parameters<Servicos[S]>[0]
  ): Promise<ReturnType<Servicos[S]>> {
    this.ligacao ??= this.ligar().catch((erro) => {
      this.ligacao = null
      throw erro
    })
    return this.mandar((await this.ligacao).enviar, servico, dados)
  }

  /** Situação dos agentes que já estavam vivos quando o app abriu. */
  async situacoes(): Promise<Record<string, Situacao>> {
    await this.pedir('ocupados', { dono: '-' })
    return (await this.ligacao!).situacoes
  }

  private mandar<S extends keyof Servicos>(
    enviar: Ligacao['enviar'],
    servico: S,
    dados: Parameters<Servicos[S]>[0]
  ): Promise<ReturnType<Servicos[S]>> {
    const n = this.proximo++
    return new Promise((pronto, falhou) => {
      this.esperas.set(n, { pronto: pronto as Espera['pronto'], falhou })
      enviar({ n, servico, dados })
    })
  }

  private lerEndereco(): Endereco | null {
    try {
      const lido = JSON.parse(readFileSync(join(this.pasta, 'hospedeiro.json'), 'utf8')) as Endereco
      return lido
    } catch {
      return null
    }
  }

  private async ligar(): Promise<Ligacao> {
    const conhecido = this.lerEndereco()
    if (conhecido && conhecido.protocolo !== VERSAO_DO_PROTOCOLO) {
      await this.despedir(conhecido)
      rmSync(join(this.pasta, 'hospedeiro.json'), { force: true })
    } else if (conhecido) {
      const ligacao = await this.entrar(conhecido).catch(() => null)
      if (ligacao) {
        return ligacao
      }
      rmSync(join(this.pasta, 'hospedeiro.json'), { force: true })
    }
    this.nascer()
    for (let i = 0; i < 400; i++) {
      await new Promise((pronto) => setTimeout(pronto, 50))
      const novo = this.lerEndereco()
      if (novo) {
        return this.entrar(novo)
      }
    }
    throw new ErroDoApp('terminais-nao-abriram')
  }

  /**
   * Depois de atualizar o app, o processo da versão anterior pode estar vivo. Sem nada trabalhando, ele
   * é encerrado; com um agente no meio do caminho, fica como está, e o registro conta.
   * `entrar`, `ocupados` e `encerrarTodos` não podem mudar entre versões, por causa disto.
   */
  private despedir({ onde, senha }: Endereco): Promise<void> {
    return new Promise((pronto) => {
      const soquete = connect(onde)
      soquete.setTimeout(5000, () => soquete.destroy())
      soquete.on('error', () => soquete.destroy())
      soquete.on('close', () => pronto())
      const enviar = ligarMensagens(soquete, (m) => {
        if ('n' in m && m.n === 2 && 'valor' in m) {
          if (Array.isArray(m.valor) && m.valor.length === 0) {
            enviar({ n: 3, servico: 'encerrarTodos', dados: null })
          } else {
            registrar('info', 'hospedeiro', 'versão anterior continua viva: há algo trabalhando')
            soquete.end()
          }
        } else if ('n' in m && m.n === 3) {
          soquete.end()
        }
      })
      soquete.on('connect', () => {
        enviar({ n: 1, servico: 'entrar', dados: { senha, path: process.env.PATH ?? '' } })
        enviar({ n: 2, servico: 'ocupados', dados: {} })
      })
    })
  }

  private nascer(): void {
    // O próprio Electron, em modo Node: não depende de nada instalado no computador.
    const args = [process.execPath, join(import.meta.dirname, 'hospedeiro.js'), this.pasta]
    const [programa, ...resto] = semHeranca(args)
    const processo = spawn(programa!, resto, {
      cwd: this.pasta,
      // O PowerShell não roda solto; quem fica solto é o processo que ele abre.
      detached: !/powershell\.exe$/i.test(programa!),
      stdio: 'ignore',
      windowsHide: true,
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }
    })
    processo.on('error', (erro) => registrar('erro', 'hospedeiro', erro))
    processo.on('exit', (codigo) => {
      if (codigo) {
        registrar('erro', 'hospedeiro', `saiu com ${codigo}`)
      }
    })
    processo.unref()
    registrar('info', 'hospedeiro', `nasceu ${processo.pid}`)
  }

  private entrar({ onde, senha }: Endereco): Promise<Ligacao> {
    return new Promise((pronto, falhou) => {
      const soquete = connect(onde)
      const enviar = ligarMensagens(soquete, (m) => this.receber(m))
      const prazo = setTimeout(() => soquete.destroy(new Error('sem resposta')), 5000)
      let entrou = false
      soquete.on('error', falhou)
      soquete.on('connect', () => {
        const path = process.env.PATH ?? ''
        this.mandar(enviar, 'entrar', { senha, path }).then(({ situacoes }) => {
          entrou = true
          clearTimeout(prazo)
          pronto({ enviar, soquete, situacoes })
        }, falhou)
      })
      soquete.on('close', () => {
        clearTimeout(prazo)
        this.ligacao = null
        const erro = new ErroDoApp('terminais-cairam')
        this.esperas.forEach((e) => e.falhou(erro))
        this.esperas.clear()
        falhou(erro)
        if (entrou) {
          registrar('erro', 'hospedeiro', 'a ligação caiu')
          this.aoCair()
        }
      })
    })
  }

  private receber(mensagem: Mensagem): void {
    if ('noticia' in mensagem) {
      this.aoSaber(mensagem.noticia, mensagem.dados as never)
    } else if (!('servico' in mensagem)) {
      const espera = this.esperas.get(mensagem.n)
      this.esperas.delete(mensagem.n)
      if (mensagem.erro) {
        espera?.falhou(new ErroDoApp(mensagem.erro.codigo, mensagem.erro.detalhe))
      } else {
        espera?.pronto(mensagem.valor)
      }
    }
  }
}

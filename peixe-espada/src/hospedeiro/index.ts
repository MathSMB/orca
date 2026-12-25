import { randomBytes, timingSafeEqual } from 'node:crypto'
import { chmodSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Socket } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { esquecerProgramas } from '../base/programas'
import { ErroDoApp } from '../comum/contrato'
import { Agentes } from './agentes'
import { Conversas } from './conversas'
import {
  ligarMensagens,
  VERSAO_DO_PROTOCOLO,
  type Endereco,
  type Mensagem,
  type Noticias,
  type Servicos
} from './protocolo'
import { Terminais } from './terminais'

// Processo que guarda os terminais. Ele continua vivo quando a janela fecha, e é por isso que um
// agente não para no meio do trabalho. Sem terminais e sem app, ele se encerra sozinho.

const pasta = process.argv[2]!
const ESPERA_SEM_USO = 15_000

/** Só o app conectado e autenticado recebe notícias. */
let app: { enviar: (m: Mensagem) => void; soquete: Socket } | null = null
const contar = <N extends keyof Noticias>(noticia: N, dados: Noticias[N]) =>
  app?.enviar({ noticia, dados })

const agentes = new Agentes(pasta, (id, situacao) => contar('situacao', { id, situacao }))
const terminais = new Terminais(
  agentes,
  (id, texto) => contar('dados', { id, texto }),
  (id, codigo) => {
    contar('fim', { id, codigo })
    conferirUso()
  },
  (id, endereco) => contar('servidor', { id, endereco })
)

const conversas = new Conversas(agentes, (id, mudancas) => contar('chat', { id, mudancas }))

const senha = randomBytes(32).toString('hex')
const arquivoDoEndereco = join(pasta, 'hospedeiro.json')

const servicos: { [S in keyof Servicos]: (d: Parameters<Servicos[S]>[0]) => unknown } = {
  entrar: ({ path }) => {
    // Programas instalados depois que este processo nasceu também precisam ser achados.
    process.env.PATH = path
    esquecerProgramas()
    return { situacoes: agentes.todas() }
  },
  abrir: (pedido) => terminais.abrir(pedido),
  escrever: ({ id, texto }) => terminais.escrever(id, texto),
  tamanho: ({ id, colunas, linhas }) => terminais.tamanho(id, colunas, linhas),
  recebi: ({ id, quantos }) => terminais.recebi(id, quantos),
  guardar: ({ id }) => terminais.guardar(id),
  encerrar: ({ id }) => terminais.encerrar(id),
  encerrarDe: ({ dono }) =>
    Promise.all([terminais.encerrarDe(dono), conversas.encerrar(conversas.abertas(dono))]),
  encerrarTodos: () => {
    terminais.encerrarTodos()
    return conversas.encerrar(conversas.abertas())
  },
  fotografar: ({ dono }) => terminais.fotografar(dono),
  ocupados: async ({ dono }) => [
    ...(await terminais.ocupados(terminais.abertos(dono))),
    ...conversas.ocupadas(dono)
  ],
  processos: () => [...terminais.processos(), ...conversas.processos()],
  chatAbrir: (pedido) => conversas.abrir(pedido),
  chatEnviar: ({ id, texto }) => conversas.enviar(id, texto),
  chatResponder: ({ id, ...resposta }) => conversas.responder(id, resposta),
  chatInterromper: ({ id }) => conversas.interromper(id),
  chatModo: ({ id, modo }) => conversas.mudarModo(id, modo),
  chatModelo: ({ id, modelo }) => conversas.mudarModelo(id, modelo),
  chatEncerrar: ({ id }) => conversas.encerrar([id])
}

function senhaCerta(dados: unknown): boolean {
  const dada = Buffer.from(String((dados as { senha?: unknown } | null)?.senha ?? ''))
  const certa = Buffer.from(senha)
  return dada.length === certa.length && timingSafeEqual(dada, certa)
}

const servidor = createServer((soquete) => {
  let entrou = false
  const prazo = setTimeout(() => !entrou && soquete.destroy(), 3000)
  soquete.on('error', () => soquete.destroy())
  const enviar = ligarMensagens(soquete, (mensagem) => {
    if (!('servico' in mensagem) || !Object.hasOwn(servicos, mensagem.servico)) {
      soquete.destroy()
      return
    }
    if (!entrou) {
      if (mensagem.servico !== 'entrar' || !senhaCerta(mensagem.dados)) {
        soquete.destroy()
        return
      }
      entrou = true
      app?.soquete.destroy()
      app = { enviar, soquete }
    }
    const { n, servico, dados } = mensagem
    Promise.try(() => servicos[servico](dados as never)).then(
      (valor) => enviar({ n, valor }),
      (erro: unknown) =>
        enviar({
          n,
          erro:
            erro instanceof ErroDoApp
              ? { codigo: erro.codigo, detalhe: erro.detalhe }
              : { codigo: 'falha', detalhe: String((erro as Error).message) }
        })
    )
  })
  soquete.on('close', () => {
    clearTimeout(prazo)
    if (app?.soquete === soquete) {
      app = null
      terminais.semTela()
      conferirUso()
    }
  })
})

function sair(): void {
  rmSync(arquivoDoEndereco, { force: true })
  process.exit(0)
}

let espera: NodeJS.Timeout | undefined
function conferirUso(): void {
  clearTimeout(espera)
  espera = setTimeout(() => {
    if (!app && terminais.abertos().length + conversas.abertas().length === 0) {
      sair()
    }
  }, ESPERA_SEM_USO)
}

function escolherLugar(): string {
  if (process.platform === 'win32') {
    return `\\\\.\\pipe\\peixe-espada-${randomBytes(12).toString('hex')}`
  }
  const aqui = join(pasta, `h-${process.pid}.sock`)
  // Soquetes têm limite de cerca de cem letras no caminho.
  return aqui.length < 100 ? aqui : join(mkdtempSync(join(tmpdir(), 'peixe-')), 'h.sock')
}

process.on('uncaughtException', (erro) => {
  // Um erro aqui não pode levar junto os agentes que estão trabalhando.
  writeFileSync(join(pasta, 'hospedeiro-erro.log'), `${new Date().toISOString()} ${erro.stack}\n`, {
    flag: 'a'
  })
})

await agentes.ligar()
const onde = escolherLugar()
servidor.listen(onde, () => {
  if (process.platform !== 'win32') {
    chmodSync(onde, 0o600)
  }
  const endereco: Endereco = {
    protocolo: VERSAO_DO_PROTOCOLO,
    onde,
    senha,
    pid: process.pid
  }
  // Trocar o nome é uma operação só: o app nunca lê um arquivo pela metade.
  const parcial = `${arquivoDoEndereco}.${process.pid}`
  writeFileSync(parcial, JSON.stringify(endereco), { mode: 0o600 })
  renameSync(parcial, arquivoDoEndereco)
  conferirUso()
})

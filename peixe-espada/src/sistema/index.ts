import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  Menu,
  nativeTheme,
  Notification,
  session,
  shell
} from 'electron'
import { release } from 'node:os'
import { join } from 'node:path'
import {
  ErroDoApp,
  esquemaConfig,
  type Avisos,
  type Config,
  type Rascunho
} from '../comum/contrato'
import { lerLayout, todasAsAbas } from '../comum/layout'
import { criarTextos, escolherIdioma } from '../comum/textos'
import { agentes, separarComando } from '../comum/agentes'
import { Hospedeiro } from './hospedeiro'
import { medir } from './recursos'
import { lerArea } from './area'
import { Dados } from './dados'
import * as arquivos from './arquivos'
import { buscar } from './busca'
import { caminhoSeguro } from './caminhos'
import * as github from './github'
import { criarJanela } from './janela'
import { enderecoPermitido } from './links'
import { abrirFerramentas, apontar, pararDeApontar, protegerNavegador } from './navegador'
import { criarAvisar, ligarPonte } from './ponte'
import { acharPrograma, carregarPathDoMac, esquecerProgramas } from '../base/programas'
import { conversasDoClaude } from './conversas'
import { Projetos } from './projetos'
import { escreverMensagem } from './mensagem'
import * as mudancas from './mudancas'
import { reservarProtocolo, servirTela } from './protocolo'
import { abrirRegistro, registrar } from './registro'

// O Windows só mostra notificações de apps com identidade.
app.setAppUserModelId('dev.peixe-espada.app')
if (process.env.PEIXE_DADOS) {
  app.setPath('userData', process.env.PEIXE_DADOS)
}

let janela: BrowserWindow | null = null
let saindo = false
app.on('before-quit', () => {
  saindo = true
})
const tela = () => janela?.webContents
const avisar = criarAvisar(tela)

const temas = { sistema: 'system', claro: 'light', escuro: 'dark' } as const

async function iniciar(): Promise<void> {
  // O corretor ortográfico pede dicionários ao Google assim que a sessão nasce.
  session.defaultSession.setSpellCheckerLanguages([])
  session.defaultSession.setSpellCheckerEnabled(false)
  servirTela()
  const pasta = app.getPath('userData')
  const registro = abrirRegistro(pasta)
  registrar('info', 'inicio', `${app.getVersion()} ${process.platform}`)
  const dados = new Dados(join(pasta, 'peixe-espada.db'))
  const hospedeiro = new Hospedeiro(
    pasta,
    (noticia, conteudo) => {
      const avisos = {
        dados: 'terminal:dados',
        fim: 'terminal:fim',
        servidor: 'terminal:servidor',
        situacao: 'agente:situacao',
        chat: 'chat:mudou'
      }
      avisar(avisos[noticia] as 'terminal:dados', conteudo as Avisos['terminal:dados'])
    },
    () => avisar('terminais:cairam', null)
  )
  /** Guarda o que está escrito nos terminais antes de encerrá-los. */
  const guardarTelas = async (dono?: string) => {
    const fotos = await hospedeiro.pedir('fotografar', dono ? { dono } : {})
    for (const [id, foto] of Object.entries(fotos)) {
      dados.gravar(`tela:${id}`, foto)
    }
  }
  const idiomaAtual = () => escolherIdioma(dados.config().idioma, app.getLocale())
  const textos = criarTextos(idiomaAtual())
  nativeTheme.themeSource = temas[dados.config().tema]

  const projetos = new Projetos(
    dados,
    process.env.PEIXE_TAREFAS ?? join(app.getPath('home'), 'peixe-espada')
  )
  const { tarefas } = projetos.lista()
  const abas = tarefas.flatMap(({ id }) => todasAsAbas(lerLayout(dados.ler(`layout:${id}`))))
  dados.limparSobras(
    tarefas.map((x) => x.id),
    abas.map((a) => a.id)
  )
  const ramoDe = async (onde: string) => {
    const { ramo } = await mudancas.estado(onde)
    if (!ramo) {
      throw new ErroDoApp('sem-branch')
    }
    return ramo
  }
  let observada = ''
  const observador = new arquivos.Observador((mudou) =>
    avisar('arquivo:mudou', { tarefaId: observada, pasta: mudou })
  )
  const chaveDoRascunho = (tarefaId: string, caminho: string) => `rascunho:${tarefaId}:${caminho}`
  const noDisco = (tarefaId: string, caminho: string) => {
    if (!caminho) {
      throw new ErroDoApp('fora-da-tarefa')
    }
    return caminhoSeguro(projetos.pasta(tarefaId), caminho)
  }
  const escolherPasta = async (titulo: string) => {
    const { filePaths } = await dialog.showOpenDialog(janela!, {
      title: titulo,
      properties: ['openDirectory', 'createDirectory']
    })
    return filePaths[0] ?? null
  }

  ligarPonte(tela, {
    'app:inicio': async () => ({
      ...projetos.lista(),
      tarefaAtiva: (dados.ler('tarefaAtiva') as string | undefined) ?? null,
      layouts: Object.fromEntries(
        projetos.lista().tarefas.map(({ id }) => [id, dados.ler(`layout:${id}`)])
      ),
      situacoes: await hospedeiro.situacoes(),
      vivos: await hospedeiro.pedir('processos', null),
      config: dados.config(),
      idioma: idiomaAtual(),
      plataforma: process.platform,
      windows: process.platform === 'win32' ? Number(release().split('.')[2]) || 0 : 0,
      versao: app.getVersion()
    }),
    'config:gravar': (mudanca) => {
      const config: Config = esquemaConfig.parse({ ...dados.config(), ...mudanca })
      dados.gravar('config', config)
      nativeTheme.themeSource = temas[config.tema]
      void textos.changeLanguage(idiomaAtual())
      return { config, idioma: idiomaAtual() }
    },
    'layout:gravar': ({ tarefaId, layout }) => {
      projetos.tarefa(tarefaId)
      dados.gravar(`layout:${tarefaId}`, layout)
    },
    'tarefa:ativar': ({ id }) => dados.gravar('tarefaAtiva', id),
    'projeto:escolher': () => escolherPasta(textos.t('projeto.abrirPasta')),
    'projeto:adicionar': async ({ caminho }) => ({
      tarefaId: await projetos.adicionar(caminho),
      ...projetos.lista()
    }),
    'projeto:clonar': async ({ endereco }) => {
      const destino = await escolherPasta(textos.t('projeto.clonar.titulo'))
      return destino
        ? { tarefaId: await projetos.clonar(endereco.trim(), destino), ...projetos.lista() }
        : null
    },
    'projeto:mudar': ({ id, ...mudanca }) => {
      projetos.mudarProjeto(id, mudanca)
      return projetos.lista()
    },
    'projeto:remover': async ({ id }) => {
      const dele = projetos.lista().tarefas.filter((x) => x.projetoId === id)
      await Promise.all(dele.map((x) => hospedeiro.pedir('encerrarDe', { dono: x.id })))
      observador.parar()
      projetos.removerProjeto(id)
      return projetos.lista()
    },
    'projeto:ramos': ({ id }) => projetos.ramos(id),
    'tarefa:criar': async ({ projetoId, nome, base }) => {
      const tarefaId = await projetos.criar(projetoId, nome, base)
      return { tarefaId, ...projetos.lista() }
    },
    'tarefa:mudar': ({ id, ...mudanca }) => {
      projetos.mudarTarefa(id, mudanca)
      return projetos.lista()
    },
    'tarefa:risco': ({ id }) => projetos.risco(id),
    'tarefa:apagar': async ({ id }) => {
      await hospedeiro.pedir('encerrarDe', { dono: id })
      observador.parar()
      await projetos.apagar(id)
      return projetos.lista()
    },
    'pasta:mostrar': async ({ tarefaId }) => void (await shell.openPath(projetos.pasta(tarefaId))),
    'tarefa:dormir': async ({ id }) => {
      await guardarTelas(id)
      await hospedeiro.pedir('encerrarDe', { dono: id })
      projetos.dormir(id, true)
      return projetos.lista()
    },
    'tarefa:acordar': ({ id }) => {
      projetos.dormir(id, false)
      return projetos.lista()
    },
    'recursos:ler': async () => ({
      tarefas: await medir(await hospedeiro.pedir('processos', null)),
      app: app.getAppMetrics().reduce((soma, p) => soma + p.memory.workingSetSize * 1024, 0)
    }),
    'terminais:encerrar': () => hospedeiro.pedir('encerrarTodos', null),
    'terminal:abrir': async ({ tarefaId, ...pedido }) => {
      const tarefa = projetos.tarefa(tarefaId)
      const chaveDaTela = `tela:${pedido.id}`
      const antes = dados.ler(chaveDaTela) as string | undefined
      dados.apagar(chaveDaTela)
      const aberto = await hospedeiro.pedir('abrir', {
        ...pedido,
        proprio: dados.config().agentesProprios.find((a) => a.id === pedido.agente),
        dono: tarefaId,
        pasta: projetos.pasta(tarefaId),
        env: {
          PEIXE_TAREFA: tarefa.nome,
          PEIXE_PROJETO: projetos.projeto(tarefa.projetoId).caminho
        }
      })
      return antes && !aberto.tela ? { ...aberto, antes } : aberto
    },
    'registro:mostrar': () => shell.showItemInFolder(registro),
    'agente:instalados': () => {
      esquecerProgramas()
      const proprios = dados
        .config()
        .agentesProprios.filter((a) => acharPrograma(separarComando(a.comando)[0] ?? ''))
      return [...agentes.filter((a) => acharPrograma(a.programa)), ...proprios].map((a) => a.id)
    },
    'agente:conversas': ({ tarefaId }) => conversasDoClaude(projetos.pasta(tarefaId)),
    avisar: ({ titulo, texto, terminalId }) => {
      if (!janela || janela.isFocused() || !dados.config().avisos) {
        return
      }
      janela.flashFrame(true)
      const nota = new Notification({ title: titulo, body: texto })
      nota.on('click', () => {
        janela?.show()
        janela?.focus()
        avisar('terminal:mostrar', { id: terminalId })
      })
      nota.show()
    },
    'terminal:escrever': (pedido) => hospedeiro.pedir('escrever', pedido),
    'terminal:tamanho': (pedido) => hospedeiro.pedir('tamanho', pedido),
    'terminal:recebi': (pedido) => hospedeiro.pedir('recebi', pedido),
    'terminal:guardar': (pedido) => hospedeiro.pedir('guardar', pedido),
    'terminal:encerrar': (pedido) => hospedeiro.pedir('encerrar', pedido),
    'arquivo:listar': ({ tarefaId, pasta: qual }) =>
      arquivos.listar(projetos.pasta(tarefaId), qual),
    'arquivo:ler': async ({ tarefaId, caminho }) => {
      const lido = await arquivos.ler(projetos.pasta(tarefaId), caminho)
      const rascunho = dados.ler(chaveDoRascunho(tarefaId, caminho)) as Rascunho | undefined
      return rascunho ? { ...lido, rascunho } : lido
    },
    'arquivo:gravar': ({ tarefaId, caminho, texto, versao }) =>
      arquivos.gravar(projetos.pasta(tarefaId), caminho, texto, versao),
    'arquivo:criar': ({ tarefaId, caminho, pasta: ehPasta }) =>
      arquivos.criar(projetos.pasta(tarefaId), caminho, ehPasta),
    'arquivo:renomear': ({ tarefaId, de, para }) =>
      arquivos.renomear(projetos.pasta(tarefaId), de, para),
    'arquivo:apagar': ({ tarefaId, caminho }) => shell.trashItem(noDisco(tarefaId, caminho)),
    'arquivo:mostrar': ({ tarefaId, caminho }) =>
      shell.showItemInFolder(noDisco(tarefaId, caminho)),
    'arquivo:todos': ({ tarefaId }) => {
      const { projetoId } = projetos.tarefa(tarefaId)
      return arquivos.todos(projetos.pasta(tarefaId), projetos.projeto(projetoId).git)
    },
    'arquivo:achar': ({ tarefaId, caminhos }) => arquivos.achar(projetos.pasta(tarefaId), caminhos),
    'arquivo:observar': ({ tarefaId, pastas }) => {
      observada = tarefaId
      observador.observar(projetos.pasta(tarefaId), pastas)
    },
    'rascunho:gravar': ({ tarefaId, caminho, rascunho }) => {
      projetos.tarefa(tarefaId)
      if (rascunho) {
        dados.gravar(chaveDoRascunho(tarefaId, caminho), rascunho)
      } else {
        dados.apagar(chaveDoRascunho(tarefaId, caminho))
      }
    },
    'busca:texto': ({ tarefaId, busca }) => buscar(projetos.pasta(tarefaId), busca),
    'git:estado': ({ tarefaId }) => mudancas.estado(projetos.pasta(tarefaId)),
    'git:base': ({ tarefaId }) =>
      mudancas.desdeABase(projetos.pasta(tarefaId), projetos.tarefa(tarefaId).base),
    'git:revisao': ({ tarefaId }) =>
      mudancas.revisao(projetos.pasta(tarefaId), projetos.tarefa(tarefaId).base),
    'git:comparar': ({ tarefaId, caminho, contra, antigo }) =>
      mudancas.comparar(
        projetos.pasta(tarefaId),
        caminho,
        contra,
        projetos.tarefa(tarefaId).base,
        antigo
      ),
    'git:preparar': async ({ tarefaId, caminhos }) =>
      void (await mudancas.preparar(projetos.pasta(tarefaId), caminhos)),
    'git:despreparar': async ({ tarefaId, caminhos }) =>
      void (await mudancas.despreparar(projetos.pasta(tarefaId), caminhos)),
    'git:descartar': ({ tarefaId, caminhos }) =>
      mudancas.descartar(projetos.pasta(tarefaId), caminhos, (c) => shell.trashItem(c)),
    'git:commitar': ({ tarefaId, mensagem }) =>
      mudancas.commitar(projetos.pasta(tarefaId), mensagem),
    'git:escrever-mensagem': async ({ tarefaId }) => {
      const onde = projetos.pasta(tarefaId)
      return escreverMensagem(onde, await mudancas.resumo(onde))
    },
    'git:enviar': ({ tarefaId }) => mudancas.enviar(projetos.pasta(tarefaId)),
    'git:puxar': ({ tarefaId }) => mudancas.puxar(projetos.pasta(tarefaId)),
    'git:resolver': ({ tarefaId, caminho, lado }) =>
      mudancas.resolver(projetos.pasta(tarefaId), caminho, lado),
    'git:abortar': ({ tarefaId }) => mudancas.abortar(projetos.pasta(tarefaId)),
    'git:historico': ({ tarefaId, pular }) => mudancas.historico(projetos.pasta(tarefaId), pular),
    'git:commit': ({ tarefaId, hash }) => mudancas.arquivosDoCommit(projetos.pasta(tarefaId), hash),
    'github:pr': async ({ tarefaId }) => {
      const onde = projetos.pasta(tarefaId)
      return github.verPR(onde, await ramoDe(onde))
    },
    'github:criar': async ({ tarefaId, ...pedido }) => {
      const onde = projetos.pasta(tarefaId)
      await github.criarPR(onde, await ramoDe(onde), pedido)
    },
    'github:unir': ({ modo, ...pr }) => github.unirPR(pr, modo),
    'github:registro': ({ onde, trabalho }) => github.registroDaFalha(onde, trabalho),
    'github:issues': ({ tarefaId }) => github.issues(projetos.pasta(tarefaId)),
    'chat:abrir': ({ tarefaId, ...pedido }) =>
      hospedeiro.pedir('chatAbrir', {
        ...pedido,
        dono: tarefaId,
        pasta: projetos.pasta(tarefaId)
      }),
    'chat:enviar': (pedido) => hospedeiro.pedir('chatEnviar', pedido),
    'chat:responder': (pedido) => hospedeiro.pedir('chatResponder', pedido),
    'chat:interromper': (pedido) => hospedeiro.pedir('chatInterromper', pedido),
    'chat:modo': (pedido) => hospedeiro.pedir('chatModo', pedido),
    'chat:modelo': (pedido) => hospedeiro.pedir('chatModelo', pedido),
    'chat:encerrar': (pedido) => hospedeiro.pedir('chatEncerrar', pedido),
    'navegador:apontar': ({ webContentsId }) => apontar(webContentsId, tela()),
    'navegador:parar-de-apontar': ({ webContentsId }) => pararDeApontar(webContentsId, tela()),
    'navegador:ferramentas': ({ webContentsId }) => abrirFerramentas(webContentsId, tela()),
    'link:abrir': async ({ endereco }) => {
      const permitido = enderecoPermitido(endereco)
      if (!permitido) {
        throw new ErroDoApp('link-recusado', endereco)
      }
      await shell.openExternal(permitido)
      return true
    },
    'area:ler': () => lerArea(),
    'area:gravar': ({ texto }) => clipboard.writeText(texto)
  })

  const abrirJanela = () => {
    const nova = criarJanela(dados)
    janela = nova
    protegerNavegador(nova.webContents, avisar)
    nova.webContents.on('render-process-gone', (_evento, { reason }) => {
      registrar('erro', 'tela-caiu', reason)
      if (reason !== 'clean-exit') {
        nova.reload()
      }
    })
    let liberado = false
    nova.on('close', (evento) => {
      if (liberado) {
        return
      }
      evento.preventDefault()
      const decidir = async () => {
        const ocupados = await hospedeiro.pedir('ocupados', {})
        if (ocupados.length > 0) {
          const { response } = await dialog.showMessageBox(nova, {
            type: 'question',
            message: textos.t('fechar.titulo'),
            detail: textos.t('fechar.detalhe', { count: ocupados.length }),
            buttons: ['fechar.manter', 'fechar.encerrar', 'cancelar'].map((b) => textos.t(b)),
            defaultId: 0,
            cancelId: 2,
            noLink: true
          })
          if (response === 0) {
            return true
          }
          if (response !== 1) {
            return false
          }
        }
        await guardarTelas()
        await hospedeiro.pedir('encerrarTodos', null)
        return true
      }
      void decidir()
        // Se nem dá para perguntar, prender o usuário na janela seria pior.
        .catch(() => true)
        .then((podeFechar) => {
          if (podeFechar) {
            liberado = true
            nova.close()
            // No Mac, fechar a janela não sai do app; Cmd+Q precisa sair.
            if (saindo) {
              app.quit()
            }
          }
          saindo = false
        })
    })
    nova.on('focus', () => nova.flashFrame(false))
    nova.on('closed', () => {
      janela = null
    })
  }
  abrirJanela()

  // No Mac, o app continua aberto sem janelas; clicar no ícone abre outra.
  app.on('activate', () => {
    if (!janela) {
      abrirJanela()
    }
  })
  app.on('second-instance', () => {
    if (janela?.isMinimized()) {
      janela.restore()
    }
    janela?.focus()
  })
}

reservarProtocolo()

// Dois apps gravando os mesmos dados se atropelariam.
if (app.requestSingleInstanceLock()) {
  // O menu padrão traz atalhos que brigam com o terminal, como Ctrl+R e Ctrl+W.
  Menu.setApplicationMenu(
    process.platform === 'darwin'
      ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }])
      : null
  )
  void app.whenReady().then(carregarPathDoMac).then(iniciar)
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit()
    }
  })
} else {
  abrirRegistro(app.getPath('userData'))
  registrar('info', 'segunda-copia', 'outra já está aberta')
  app.quit()
}

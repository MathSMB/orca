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
import { ErroDoApp, esquemaConfig, type Config, type Rascunho } from '../comum/contrato'
import { criarTextos, escolherIdioma } from '../comum/textos'
import { agentes } from '../comum/agentes'
import { Agentes } from '../hospedeiro/agentes'
import { Terminais } from '../hospedeiro/terminais'
import { lerArea } from './area'
import { Dados } from './dados'
import * as arquivos from './arquivos'
import { buscar } from './busca'
import { caminhoSeguro } from './caminhos'
import { criarJanela } from './janela'
import { enderecoPermitido } from './links'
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
const tela = () => janela?.webContents
const avisar = criarAvisar(tela)

const temas = { sistema: 'system', claro: 'light', escuro: 'dark' } as const

async function iniciar(): Promise<void> {
  // O corretor ortográfico pede dicionários ao Google assim que a sessão nasce.
  session.defaultSession.setSpellCheckerLanguages([])
  session.defaultSession.setSpellCheckerEnabled(false)
  servirTela()
  const pasta = app.getPath('userData')
  abrirRegistro(pasta)
  registrar('info', 'inicio', `${app.getVersion()} ${process.platform}`)
  const dados = new Dados(join(pasta, 'peixe-espada.db'))
  const agentesVivos = new Agentes(pasta, (id, situacao) =>
    avisar('agente:situacao', { id, situacao })
  )
  await agentesVivos.ligar()
  const terminais = new Terminais(
    agentesVivos,
    (id, texto) => avisar('terminal:dados', { id, texto }),
    (id, codigo) => avisar('terminal:fim', { id, codigo })
  )
  const idiomaAtual = () => escolherIdioma(dados.config().idioma, app.getLocale())
  const textos = criarTextos(idiomaAtual())
  nativeTheme.themeSource = temas[dados.config().tema]

  const projetos = new Projetos(
    dados,
    process.env.PEIXE_TAREFAS ?? join(app.getPath('home'), 'peixe-espada')
  )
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
    'app:inicio': () => ({
      ...projetos.lista(),
      tarefaAtiva: (dados.ler('tarefaAtiva') as string | undefined) ?? null,
      layouts: Object.fromEntries(
        projetos.lista().tarefas.map(({ id }) => [id, dados.ler(`layout:${id}`)])
      ),
      situacoes: agentesVivos.todas(),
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
    'projeto:remover': ({ id }) => {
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
      await terminais.encerrarDe(id)
      observador.parar()
      await projetos.apagar(id)
      return projetos.lista()
    },
    'pasta:mostrar': async ({ tarefaId }) => void (await shell.openPath(projetos.pasta(tarefaId))),
    'terminal:abrir': ({ tarefaId, ...pedido }) => {
      const tarefa = projetos.tarefa(tarefaId)
      return terminais.abrir({
        ...pedido,
        dono: tarefaId,
        pasta: projetos.pasta(tarefaId),
        env: {
          PEIXE_TAREFA: tarefa.nome,
          PEIXE_PROJETO: projetos.projeto(tarefa.projetoId).caminho
        }
      })
    },
    'agente:instalados': () => {
      esquecerProgramas()
      return agentes.filter((a) => acharPrograma(a.programa)).map((a) => a.id)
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
    'terminal:escrever': ({ id, texto }) => terminais.escrever(id, texto),
    'terminal:tamanho': ({ id, colunas, linhas }) => terminais.tamanho(id, colunas, linhas),
    'terminal:recebi': ({ id, quantos }) => terminais.recebi(id, quantos),
    'terminal:encerrar': ({ id }) => terminais.encerrar(id),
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
    nova.webContents.on('did-start-navigation', (evento) => {
      if (evento.isMainFrame) {
        terminais.semTela()
      }
    })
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
      void terminais.ocupados().then(async (ocupados) => {
        if (ocupados.length > 0) {
          const { response } = await dialog.showMessageBox(nova, {
            type: 'warning',
            message: textos.t('fechar.titulo'),
            detail: textos.t('fechar.detalhe', { count: ocupados.length }),
            buttons: [textos.t('fechar.sim'), textos.t('cancelar')],
            defaultId: 1,
            cancelId: 1,
            noLink: true
          })
          if (response !== 0) {
            return
          }
        }
        liberado = true
        terminais.encerrarTodos()
        nova.close()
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
  app.quit()
}

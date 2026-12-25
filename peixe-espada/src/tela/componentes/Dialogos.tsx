import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { Projeto, RiscoDeApagar, Tarefa } from '../../comum/contrato'
import { app, mostrarErro, nomeDoAgente, useApp, type Dialogo } from '../estado'
import { salvar } from '../lib/documentos'
import { pedir } from '../lib/sistema'
import { Configuracoes } from './Configuracoes'
import { Paleta } from './Paleta'
import { Botao, Campo, classeCampo, cx, Janela } from './ui'

const fechar = () => app().abrirDialogo(null)

/** Roda algo mostrando que está ocupado; em caso de erro, o diálogo continua aberto. */
function useOcupado() {
  const [ocupado, setOcupado] = useState(false)
  const tentar = async (fazer: () => Promise<void>) => {
    setOcupado(true)
    try {
      await fazer()
    } catch (erro) {
      mostrarErro(erro)
    } finally {
      setOcupado(false)
    }
  }
  return [ocupado, tentar] as const
}

const aoEnviar = (fazer: () => void) => (evento: FormEvent) => {
  evento.preventDefault()
  fazer()
}

function Rodape(p: { fazer: string; ocupado?: boolean; bloqueado?: boolean; perigo?: boolean }) {
  const { t } = useTranslation()
  return (
    <div className="mt-1 flex justify-end gap-2">
      <Botao tom="discreto" onClick={fechar}>
        {t('cancelar')}
      </Botao>
      <Botao
        type="submit"
        tom={p.perigo ? 'perigo' : 'principal'}
        disabled={p.ocupado || p.bloqueado}
      >
        {p.fazer}
      </Botao>
    </div>
  )
}

/** As primeiras palavras do pedido já dizem do que se trata. */
const nomeDoPedido = (pedido: string): string =>
  pedido.trim().split('\n')[0]!.split(/\s+/).slice(0, 6).join(' ').slice(0, 60)

function NovaTarefa({
  projetoId,
  ...inicial
}: Omit<Extract<Dialogo, { tipo: 'nova-tarefa' }>, 'tipo'>) {
  const { t } = useTranslation()
  const projetos = useApp((e) => e.projetos).filter((p) => p.git)
  const [escolhido, setEscolhido] = useState(
    projetos.find((p) => p.id === projetoId)?.id ?? projetos[0]?.id ?? ''
  )
  const instalados = useApp((e) => e.instalados)
  const preferido = useApp((e) => e.config.agentePreferido)
  const [agente, setAgente] = useState(
    instalados.includes(preferido) ? preferido : (instalados[0] ?? '')
  )
  const [pedido, setPedido] = useState(inicial.pedido ?? '')
  const [nome, setNome] = useState(inicial.nome ?? '')
  const [base, setBase] = useState('')
  const [lidos, setLidos] = useState<{ de: string; todos: string[] }>()
  const ramos = lidos?.de === escolhido ? lidos.todos : undefined
  const [ocupado, tentar] = useOcupado()

  useEffect(() => {
    if (escolhido) {
      pedir('projeto:ramos', { id: escolhido }).then((r) => {
        setLidos({ de: escolhido, todos: r.todos })
        setBase(r.atual ?? r.todos[0] ?? '')
      }, mostrarErro)
    }
  }, [escolhido])

  const podeCriar = !!escolhido && !ocupado && !!(nome.trim() || nomeDoPedido(pedido))
  const criar = () =>
    tentar(async () => {
      const { tarefaId, ...lista } = await pedir('tarefa:criar', {
        projetoId: escolhido,
        nome: nome.trim() || nomeDoPedido(pedido),
        ...(base ? { base } : {})
      })
      app().receberLista(lista)
      app().ativarNova(tarefaId, agente, pedido)
      if (agente && agente !== preferido) {
        void app().mudarConfig({ agentePreferido: agente })
      }
      fechar()
    })

  return (
    <Janela titulo={t('tarefa.nova')} descricao={t('tarefa.explica')} aoFechar={fechar}>
      <form className="flex flex-col gap-3" onSubmit={aoEnviar(() => void criar())}>
        <Campo rotulo={t('tarefa.pedido')}>
          <textarea
            autoFocus
            value={pedido}
            disabled={!agente}
            onChange={(e) => setPedido(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && podeCriar) {
                void criar()
              }
            }}
            placeholder={t('tarefa.pedido.dica')}
            className={cx(classeCampo, 'h-24 resize-none py-2')}
          />
        </Campo>
        <Campo rotulo={t('nome')}>
          <input
            maxLength={80}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder={nomeDoPedido(pedido) || t('tarefa.nome.dica')}
            className={classeCampo}
          />
        </Campo>
        <div className="grid grid-cols-3 gap-3">
          <Campo rotulo={t('tarefa.agente')}>
            <select
              value={agente}
              onChange={(e) => setAgente(e.target.value)}
              className={classeCampo}
            >
              {instalados.map((id) => (
                <option key={id} value={id}>
                  {nomeDoAgente(id)}
                </option>
              ))}
              <option value="">{t('tarefa.semAgente')}</option>
            </select>
          </Campo>
          <Campo rotulo={t('tarefa.projeto')}>
            <select
              value={escolhido}
              onChange={(e) => setEscolhido(e.target.value)}
              className={classeCampo}
            >
              {projetos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>
          </Campo>
          <Campo rotulo={t('tarefa.base')}>
            <select
              value={base}
              disabled={!ramos}
              onChange={(e) => setBase(e.target.value)}
              className={classeCampo}
            >
              {ramos?.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </Campo>
        </div>
        <Rodape
          fazer={t(ocupado ? 'tarefa.criando' : 'tarefa.criar')}
          ocupado={ocupado}
          bloqueado={!podeCriar}
        />
      </form>
    </Janela>
  )
}

function Renomear({ tarefa }: { tarefa: Tarefa }) {
  const { t } = useTranslation()
  const [nome, setNome] = useState(tarefa.nome)
  const [ocupado, tentar] = useOcupado()
  const confirmar = () =>
    tentar(async () => {
      app().receberLista(await pedir('tarefa:mudar', { id: tarefa.id, nome }))
      fechar()
    })
  return (
    <Janela titulo={t('renomear')} aoFechar={fechar}>
      <form className="flex flex-col gap-3" onSubmit={aoEnviar(() => void confirmar())}>
        <Campo rotulo={t('nome')}>
          <input
            autoFocus
            maxLength={80}
            value={nome}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setNome(e.target.value)}
            className={classeCampo}
          />
        </Campo>
        <Rodape fazer={t('salvar')} ocupado={ocupado} bloqueado={!nome.trim()} />
      </form>
    </Janela>
  )
}

function ApagarTarefa({ tarefa }: { tarefa: Tarefa }) {
  const { t } = useTranslation()
  const [risco, setRisco] = useState<RiscoDeApagar>()
  const [ocupado, tentar] = useOcupado()
  useEffect(() => {
    pedir('tarefa:risco', { id: tarefa.id }).then(setRisco, (erro) => {
      mostrarErro(erro)
      fechar()
    })
  }, [tarefa.id])
  const apagar = () =>
    tentar(async () => {
      app().receberLista(await pedir('tarefa:apagar', { id: tarefa.id }))
      fechar()
    })
  return (
    <Janela titulo={t('tarefa.apagar.titulo', { nome: tarefa.nome })} aoFechar={fechar}>
      <form className="flex flex-col gap-3" onSubmit={aoEnviar(() => void apagar())}>
        <div className="flex min-h-10 flex-col gap-1" aria-live="polite">
          {risco && risco.semCommit > 0 && (
            <p className="text-perigo">
              {t('tarefa.apagar.semCommit', { count: risco.semCommit })}
            </p>
          )}
          {risco && risco.commitsProprios > 0 && (
            <p>{t('tarefa.apagar.commits', { count: risco.commitsProprios, ramo: tarefa.ramo })}</p>
          )}
          {risco && risco.semCommit + risco.commitsProprios === 0 && (
            <p>{t('tarefa.apagar.nada')}</p>
          )}
        </div>
        <Rodape perigo fazer={t('tarefa.apagar')} ocupado={ocupado} bloqueado={!risco} />
      </form>
    </Janela>
  )
}

function Clonar() {
  const { t } = useTranslation()
  const [endereco, setEndereco] = useState('')
  const [ocupado, tentar] = useOcupado()
  const clonar = () =>
    tentar(async () => {
      const resposta = await pedir('projeto:clonar', { endereco })
      if (resposta) {
        const { tarefaId, ...lista } = resposta
        app().receberLista(lista)
        app().ativar(tarefaId)
        fechar()
      }
    })
  return (
    <Janela
      titulo={t('projeto.clonar.titulo')}
      descricao={t('projeto.clonar.dica')}
      aoFechar={fechar}
    >
      <form className="flex flex-col gap-3" onSubmit={aoEnviar(() => void clonar())}>
        <input
          autoFocus
          aria-label={t('projeto.clonar.titulo')}
          value={endereco}
          onChange={(e) => setEndereco(e.target.value)}
          placeholder="https://github.com/…"
          className={classeCampo}
        />
        <Rodape
          fazer={t(ocupado ? 'projeto.clonando' : 'projeto.clonar.fazer')}
          ocupado={ocupado}
          bloqueado={!endereco.trim()}
        />
      </form>
    </Janela>
  )
}

function ConfigDoProjeto({ projeto }: { projeto: Projeto }) {
  const { t } = useTranslation()
  const [nome, setNome] = useState(projeto.nome)
  const [preparar, setPreparar] = useState(projeto.preparar)
  const [ocupado, tentar] = useOcupado()
  const { receberLista } = app()
  const confirmar = () =>
    tentar(async () => {
      receberLista(await pedir('projeto:mudar', { id: projeto.id, nome, preparar }))
      fechar()
    })
  const remover = () =>
    tentar(async () => {
      receberLista(await pedir('projeto:remover', { id: projeto.id }))
      fechar()
    })
  return (
    <Janela titulo={t('projeto.config')} aoFechar={fechar}>
      <form className="flex flex-col gap-3" onSubmit={aoEnviar(() => void confirmar())}>
        <Campo rotulo={t('nome')}>
          <input
            maxLength={80}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            className={classeCampo}
          />
        </Campo>
        {projeto.git && (
          <Campo rotulo={t('projeto.preparar')}>
            <textarea
              value={preparar}
              spellCheck={false}
              onChange={(e) => setPreparar(e.target.value)}
              placeholder="npm install"
              className={cx(classeCampo, 'h-20 resize-none py-2 font-mono text-xs')}
            />
            <span className="text-xs text-fraco">{t('projeto.preparar.dica')}</span>
          </Campo>
        )}
        <Rodape fazer={t('salvar')} ocupado={ocupado} bloqueado={!nome.trim()} />
        <div className="flex items-center gap-3 border-t pt-3">
          <p className="flex-1 text-xs text-fraco">
            {t('projeto.remover.detalhe', { nome: projeto.nome })}
          </p>
          <Botao tom="perigo" disabled={ocupado} onClick={() => void remover()}>
            {t('projeto.remover')}
          </Botao>
        </div>
      </form>
    </Janela>
  )
}

function FecharSujo({ abaId, qual }: { abaId: string; qual: string }) {
  const { t } = useTranslation()
  const [ocupado, tentar] = useOcupado()
  const salvarEFechar = () =>
    tentar(async () => {
      const deu = await salvar(qual)
      fechar()
      if (deu) {
        app().fecharAba(abaId, true)
      }
    })
  return (
    <Janela
      titulo={t('arquivo.sujo', { nome: qual.split('/').at(-1) })}
      descricao={t('arquivo.sujo.detalhe')}
      aoFechar={fechar}
    >
      <form className="flex justify-end gap-2" onSubmit={aoEnviar(() => void salvarEFechar())}>
        <Botao tom="discreto" onClick={fechar}>
          {t('cancelar')}
        </Botao>
        <Botao
          tom="perigo"
          onClick={() => {
            fechar()
            app().fecharAba(abaId, true)
          }}
        >
          {t('arquivo.descartar')}
        </Botao>
        <Botao type="submit" autoFocus disabled={ocupado}>
          {t('arquivo.salvar')}
        </Botao>
      </form>
    </Janela>
  )
}

export function Dialogos() {
  const dialogo = useApp((e) => e.dialogo)
  const tarefas = useApp((e) => e.tarefas)
  const projetos = useApp((e) => e.projetos)
  if (!dialogo) {
    return null
  }
  if (dialogo.tipo === 'nova-tarefa') {
    const { tipo: _, ...inicial } = dialogo
    return <NovaTarefa {...inicial} />
  }
  if (dialogo.tipo === 'paleta') {
    return <Paleta modo={dialogo.modo} />
  }
  if (dialogo.tipo === 'configuracoes') {
    return <Configuracoes />
  }
  if (dialogo.tipo === 'fechar-sujo') {
    return <FecharSujo abaId={dialogo.abaId} qual={dialogo.qual} />
  }
  if (dialogo.tipo === 'clonar') {
    return <Clonar />
  }
  if (dialogo.tipo === 'projeto') {
    const projeto = projetos.find((p) => p.id === dialogo.id)
    return projeto ? <ConfigDoProjeto projeto={projeto} /> : null
  }
  const tarefa = tarefas.find((x) => x.id === dialogo.id)
  if (!tarefa) {
    return null
  }
  return dialogo.tipo === 'renomear-tarefa' ? (
    <Renomear tarefa={tarefa} />
  ) : (
    <ApagarTarefa tarefa={tarefa} />
  )
}

import {
  Copy,
  Ellipsis,
  Folder,
  FolderOpen,
  FolderPlus,
  GitBranch,
  GitFork,
  GitPullRequest,
  Moon,
  Pin,
  PinOff,
  Plus,
  Settings2,
  SquarePen,
  Sun,
  Trash2
} from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Projeto, Tarefa } from '../../comum/contrato'
import { todasAsAbas } from '../../comum/layout'
import { app, mostrarErro, useApp } from '../estado'
import { descrever, maisUrgente } from '../lib/agentes'
import { atalhoDe, mostrarAtalho } from '../lib/comandos'
import { mandar, pedir } from '../lib/sistema'
import { Sinal } from './Sinal'
import {
  BotaoIcone,
  classeCampo,
  cx,
  Item,
  ItemDeContexto,
  Menu,
  MenuDeContexto,
  Separador,
  SeparadorDeContexto
} from './ui'

export async function abrirPasta(): Promise<void> {
  try {
    const caminho = await pedir('projeto:escolher')
    if (caminho) {
      const { tarefaId, ...lista } = await pedir('projeto:adicionar', { caminho })
      app().receberLista(lista)
      app().ativar(tarefaId)
    }
  } catch (erro) {
    mostrarErro(erro)
  }
}

function Cartao({ tarefa }: { tarefa: Tarefa }) {
  const { t } = useTranslation()
  const ativa = useApp((e) => e.ativa === tarefa.id)
  const layout = useApp((e) => e.layouts[tarefa.id])
  const situacoes = useApp((e) => e.situacoes)
  const naoLidos = useApp((e) => e.naoLidos)
  const pr = useApp((e) => e.prs[tarefa.id])
  const git = useApp((e) => e.git[tarefa.id]?.estado)
  const terminais = layout ? todasAsAbas(layout) : []
  const situacao = maisUrgente(terminais.flatMap((a) => situacoes[a.id] ?? []))
  const naoLido = terminais.some((a) => naoLidos[a.id])
  const { ativar, abrirDialogo, receberLista } = app()
  const mudar = (fixada: boolean) =>
    pedir('tarefa:mudar', { id: tarefa.id, fixada }).then(receberLista, mostrarErro)
  return (
    <MenuDeContexto
      itens={
        <>
          <ItemDeContexto onSelect={() => abrirDialogo({ tipo: 'renomear-tarefa', id: tarefa.id })}>
            <SquarePen />
            {t('renomear')}
          </ItemDeContexto>
          <ItemDeContexto onSelect={() => void mudar(!tarefa.fixada)}>
            {tarefa.fixada ? <PinOff /> : <Pin />}
            {t(tarefa.fixada ? 'tarefa.soltar' : 'tarefa.fixar')}
          </ItemDeContexto>
          <ItemDeContexto
            onSelect={() => void (tarefa.dormindo ? app().acordar : app().dormir)(tarefa.id)}
          >
            {tarefa.dormindo ? <Sun /> : <Moon />}
            {t(tarefa.dormindo ? 'tarefa.acordar' : 'tarefa.dormir')}
          </ItemDeContexto>
          <SeparadorDeContexto />
          <ItemDeContexto
            onSelect={() => void pedir('pasta:mostrar', { tarefaId: tarefa.id }).catch(mostrarErro)}
          >
            <FolderOpen />
            {t('tarefa.mostrar')}
          </ItemDeContexto>
          <ItemDeContexto onSelect={() => mandar('area:gravar', { texto: tarefa.caminho })}>
            <Copy />
            {t('tarefa.copiar')}
          </ItemDeContexto>
          {!tarefa.principal && (
            <>
              <SeparadorDeContexto />
              <ItemDeContexto
                perigo
                onSelect={() => abrirDialogo({ tipo: 'apagar-tarefa', id: tarefa.id })}
              >
                <Trash2 />
                {t('tarefa.apagar')}
              </ItemDeContexto>
            </>
          )}
        </>
      }
    >
      <button
        type="button"
        aria-current={ativa}
        onClick={() => ativar(tarefa.id)}
        className={cx(
          'flex w-full flex-col rounded-lg px-2 py-1.5 text-left hover:bg-passar',
          ativa && 'bg-ativo hover:bg-ativo',
          !tarefa.existe && 'opacity-55'
        )}
      >
        <span className="flex w-full items-center gap-2">
          {situacao && <Sinal estado={situacao.estado} />}
          <span className={cx('min-w-0 flex-1 truncate font-medium', naoLido && 'font-bold')}>
            {tarefa.principal ? t('tarefa.principal') : tarefa.nome}
          </span>
          {pr && (
            <GitPullRequest
              aria-label={`PR #${pr.numero}: ${t(pr.situacao ? `github.situacao.${pr.situacao}` : `github.estado.${pr.estado}`)}`}
              className={cx(
                'size-3.5 shrink-0 text-fraco',
                pr.situacao === 'falhou' && 'text-perigo',
                pr.situacao === 'passou' && 'text-ok',
                pr.situacao === 'rodando' && 'text-espera',
                pr.estado === 'unido' && 'text-link'
              )}
            />
          )}
          {tarefa.dormindo && <Moon className="size-3 text-fraco" />}
          {tarefa.fixada && <Pin className="size-3 text-fraco" />}
        </span>
        <span className="flex w-full items-center gap-1 text-xs text-fraco">
          {tarefa.existe ? (
            <span className="truncate" title={situacao?.fazendo}>
              {situacao ? descrever(situacao) : (git?.ramo ?? tarefa.ramo ?? tarefa.nome)}
            </span>
          ) : (
            t('tarefa.ausente')
          )}
        </span>
      </button>
    </MenuDeContexto>
  )
}

function Bloco({ projeto, filtro }: { projeto: Projeto; filtro: string }) {
  const { t } = useTranslation()
  const todas = useApp((e) => e.tarefas)
  const { abrirDialogo } = app()
  const [fechado, setFechado] = useState(false)
  const dele = todas.filter(
    (x) =>
      x.projetoId === projeto.id &&
      `${x.nome} ${x.ramo ?? ''} ${projeto.nome}`.toLowerCase().includes(filtro)
  )
  if (filtro && dele.length === 0) {
    return null
  }
  const ordem = [...dele.filter((x) => x.fixada), ...dele.filter((x) => !x.fixada)]
  return (
    <section aria-label={projeto.nome} className="flex flex-col gap-0.5">
      <div className="group flex h-8 items-center gap-1 pl-2">
        <button
          type="button"
          aria-expanded={!fechado}
          onClick={() => setFechado(!fechado)}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-xs font-semibold [&_svg]:size-3.5 [&_svg]:text-fraco"
        >
          {fechado ? <Folder /> : <FolderOpen />}
          <span className="truncate">{projeto.nome}</span>
          {!projeto.git && <span className="font-normal text-fraco">{t('projeto.semGit')}</span>}
        </button>
        <Menu
          gatilho={
            <button
              type="button"
              aria-label={t('projeto.config')}
              className="grid size-6 place-items-center rounded-md text-fraco opacity-0 group-hover:opacity-100 hover:bg-passar focus-visible:opacity-100 data-[state=open]:opacity-100 [&_svg]:size-3.5"
            >
              <Ellipsis />
            </button>
          }
        >
          <Item onSelect={() => abrirDialogo({ tipo: 'projeto', id: projeto.id })}>
            <Settings2 />
            {t('projeto.config')}
          </Item>
        </Menu>
        {projeto.git && (
          <BotaoIcone
            nome={t('tarefa.nova.em', { nome: projeto.nome })}
            className="size-6"
            onClick={() => abrirDialogo({ tipo: 'nova-tarefa', projetoId: projeto.id })}
          >
            <Plus />
          </BotaoIcone>
        )}
      </div>
      {!fechado && ordem.map((tarefa) => <Cartao key={tarefa.id} tarefa={tarefa} />)}
    </section>
  )
}

export function MenuDeProjeto({ gatilho }: { gatilho: React.ReactNode }) {
  const { t } = useTranslation()
  return (
    <Menu gatilho={gatilho}>
      <Item onSelect={() => void abrirPasta()}>
        <FolderPlus />
        {t('projeto.abrirPasta')}
      </Item>
      <Item onSelect={() => app().abrirDialogo({ tipo: 'clonar' })}>
        <GitFork />
        {t('projeto.clonar')}
      </Item>
      <Separador />
      <Item
        atalho={mostrarAtalho(atalhoDe('nova-tarefa'))}
        onSelect={() => app().abrirDialogo({ tipo: 'nova-tarefa' })}
      >
        <GitBranch />
        {t('tarefa.nova')}
      </Item>
    </Menu>
  )
}

export function BarraLateral() {
  const { t } = useTranslation()
  const projetos = useApp((e) => e.projetos)
  const largura = useApp((e) => e.config.esquerdaLargura)
  const [filtro, setFiltro] = useState('')
  return (
    <aside
      aria-label={t('barra.esquerda')}
      style={{ width: largura }}
      className="flex shrink-0 flex-col"
    >
      <div className="flex items-center gap-1 px-2 pt-1 pb-1">
        <input
          type="search"
          value={filtro}
          onChange={(e) => setFiltro(e.target.value)}
          placeholder={t('buscar.tarefa')}
          aria-label={t('buscar.tarefa')}
          className={cx(classeCampo, 'h-7 bg-transparent')}
        />
        <MenuDeProjeto
          gatilho={
            <button
              type="button"
              aria-label={t('projeto.adicionar')}
              title={t('projeto.adicionar')}
              className="grid size-7 shrink-0 place-items-center rounded-md text-fraco hover:bg-passar hover:text-texto [&_svg]:size-4"
            >
              <Plus />
            </button>
          }
        />
      </div>
      <nav className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-3">
        {projetos.map((projeto) => (
          <Bloco key={projeto.id} projeto={projeto} filtro={filtro.trim().toLowerCase()} />
        ))}
      </nav>
    </aside>
  )
}

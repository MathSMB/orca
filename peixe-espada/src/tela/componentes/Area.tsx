import {
  Columns2,
  FileCode2,
  FileDiff,
  Globe,
  MessageSquare,
  Moon,
  Rows2,
  Sparkles,
  SquareTerminal,
  X
} from 'lucide-react'
import { useRef, useState, type DragEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  abaVisivel,
  ativarAba,
  firme,
  focarGrupo,
  moverAba,
  redimensionar,
  trocarAba,
  type Aba,
  type Borda,
  type Divisao,
  type Grupo,
  type No
} from '../../comum/layout'
import { app, nomeDoAgente, useApp, useLayoutAtivo } from '../estado'
import { tituloDoChat, trocarFormato, useChats } from '../chats'
import { atalhoDe, mostrarAtalho } from '../lib/comandos'
import { MenuDeNovaAba } from './NovaAba'
import { Sinal } from './Sinal'
import { TIPO_ABA } from '../lib/arrastar'
import { chave } from '../lib/documentos'
import { PainelArquivo } from './PainelArquivo'
import { PainelChat } from './PainelChat'
import { PainelMudanca } from './PainelMudanca'
import { PainelNavegador } from './PainelNavegador'
import { PainelRevisao } from './PainelRevisao'
import { PainelTerminal } from './PainelTerminal'
import {
  Alca,
  Botao,
  BotaoIcone,
  cx,
  ItemDeContexto,
  MenuDeContexto,
  SeparadorDeContexto
} from './ui'

export function nomeDaAba(aba: Aba, shells: Record<string, string>, padrao: string): string {
  switch (aba.tipo) {
    case 'terminal':
      return aba.titulo ?? shells[aba.id] ?? padrao
    case 'navegador':
      return URL.canParse(aba.endereco) && new URL(aba.endereco).host
        ? new URL(aba.endereco).host
        : padrao
    case 'revisao':
      return padrao
    case 'chat':
      return aba.titulo ?? 'Chat'
    default:
      return aba.caminho.split('/').at(-1)!
  }
}

function IconeDaAba({ aba }: { aba: Aba }) {
  const Icone = {
    terminal: SquareTerminal,
    arquivo: FileCode2,
    mudanca: FileDiff,
    navegador: Globe,
    revisao: FileDiff,
    chat: MessageSquare
  }[aba.tipo]
  return <Icone />
}

function focarConteudo(grupoId: string): void {
  document
    .querySelector<HTMLElement>(
      [
        '.xterm-helper-textarea',
        '[role=log] ~ textarea',
        '.native-edit-context',
        '.monaco-editor textarea'
      ]
        .map((alvo) => `[data-grupo="${grupoId}"] ${alvo}`)
        .join(',')
    )
    ?.focus()
}

function OrelhaDaAba({ aba, visivel, grupo }: { aba: Aba; visivel: boolean; grupo: Grupo }) {
  const { t } = useTranslation()
  const nomeSimples = useApp((e) =>
    nomeDaAba(
      aba,
      e.shells,
      t(aba.tipo === 'navegador' || aba.tipo === 'revisao' ? aba.tipo : 'aba.terminal')
    )
  )
  const pedido = useChats(tituloDoChat(aba.id))
  const nome = aba.tipo === 'chat' && !aba.titulo && pedido ? pedido : nomeSimples
  const situacao = useApp((e) => e.situacoes[aba.id])
  const naoLido = useApp((e) => e.naoLidos[aba.id])
  const sujo = useApp((e) => 'caminho' in aba && e.documentos[chave(e.ativa!, aba.caminho)]?.sujo)
  const [renomeando, setRenomeando] = useState(false)
  const { mudarLayout, fecharAba } = app()
  const renomear = (titulo: string) => {
    setRenomeando(false)
    mudarLayout((l) =>
      trocarAba(l, aba.id, (a) => ({ ...a, titulo: titulo.trim() || undefined }) as Aba)
    )
  }
  return (
    <MenuDeContexto
      itens={
        <>
          {aba.tipo === 'terminal' && aba.agente === 'claude' && aba.sessao && (
            <ItemDeContexto onSelect={() => void trocarFormato(aba.id, aba.sessao!, 'chat')}>
              {t('chat.paraChat')}
            </ItemDeContexto>
          )}
          {(aba.tipo === 'terminal' || aba.tipo === 'chat') && (
            <ItemDeContexto onSelect={() => setTimeout(() => setRenomeando(true))}>
              {t('renomear')}
            </ItemDeContexto>
          )}
          <ItemDeContexto
            atalho={mostrarAtalho(atalhoDe('fechar-aba'))}
            onSelect={() => fecharAba(aba.id)}
          >
            {t('aba.fechar')}
          </ItemDeContexto>
          {grupo.abas.length > 1 && (
            <ItemDeContexto
              onSelect={() =>
                grupo.abas.filter((a) => a.id !== aba.id).forEach((a) => fecharAba(a.id))
              }
            >
              {t('aba.fecharOutras')}
            </ItemDeContexto>
          )}
          <SeparadorDeContexto />
          <ItemDeContexto onSelect={() => app().reabrirAba()}>{t('aba.reabrir')}</ItemDeContexto>
        </>
      }
    >
      <div
        role="presentation"
        draggable={!renomeando}
        data-aba={aba.id}
        onDragStart={(e) => {
          e.dataTransfer.setData(TIPO_ABA, aba.id)
          e.dataTransfer.effectAllowed = 'move'
        }}
        // Ativar ao apertar, e não ao soltar, é o que faz a troca parecer instantânea.
        onPointerDown={(e) => {
          if (e.button === 0) {
            mudarLayout((l) => ativarAba(l, aba.id))
          }
        }}
        // O clique deixa o foco na aba; quem clica quer digitar no que ela mostra.
        onClick={() => !renomeando && focarConteudo(grupo.id)}
        onAuxClick={(e) => e.button === 1 && fecharAba(aba.id)}
        onDoubleClick={() =>
          aba.tipo === 'terminal' || aba.tipo === 'chat'
            ? setRenomeando(true)
            : mudarLayout((l) => trocarAba(l, aba.id, firme))
        }
        className={cx(
          'group/aba flex h-[26px] max-w-52 min-w-20 shrink items-center gap-1.5 rounded-md pr-1 pl-2.5 text-fraco hover:bg-passar [&_svg]:size-3.5 [&_svg]:shrink-0',
          visivel && 'bg-ativo text-texto hover:bg-ativo'
        )}
      >
        {renomeando ? (
          <input
            autoFocus
            defaultValue={nome}
            aria-label={t('renomear')}
            onFocus={(e) => e.target.select()}
            onBlur={(e) => renomear(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === 'Enter' || e.key === 'Escape') {
                renomear(
                  e.key === 'Enter' ? e.currentTarget.value : ('titulo' in aba && aba.titulo) || ''
                )
              }
            }}
            className="w-24 min-w-0 flex-1 bg-transparent outline-none select-text"
          />
        ) : (
          <div
            role="tab"
            tabIndex={visivel ? 0 : -1}
            aria-selected={visivel}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                mudarLayout((l) => ativarAba(l, aba.id))
              } else if (e.key === 'Delete') {
                fecharAba(aba.id)
              }
            }}
            className="flex min-w-0 flex-1 items-center gap-1.5 rounded"
          >
            {situacao ? <Sinal estado={situacao.estado} /> : <IconeDaAba aba={aba} />}
            <span
              className={cx(
                'min-w-0 flex-1 truncate',
                naoLido && 'font-semibold text-texto',
                'previa' in aba && aba.previa && 'italic'
              )}
            >
              {nome}
            </span>
          </div>
        )}
        <button
          type="button"
          // Só para o mouse: pelo teclado, Delete na aba, o atalho ou o menu fazem o mesmo.
          aria-hidden
          tabIndex={-1}
          title={t('aba.fechar')}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => fecharAba(aba.id)}
          className={cx(
            'grid size-[18px] shrink-0 place-items-center rounded opacity-0 group-hover/aba:opacity-100 hover:bg-ativo [&_svg]:size-3',
            visivel && 'opacity-60'
          )}
        >
          {sujo ? <span className="size-2 rounded-full bg-texto group-hover/aba:hidden" /> : null}
          <X className={cx(sujo && 'hidden group-hover/aba:block')} />
        </button>
      </div>
    </MenuDeContexto>
  )
}

function bordaSobOPonteiro(e: DragEvent, caixa: DOMRect): Borda | undefined {
  const x = (e.clientX - caixa.left) / caixa.width
  const y = (e.clientY - caixa.top) / caixa.height
  const distancias: [number, Borda][] = [
    [x, 'esquerda'],
    [1 - x, 'direita'],
    [y, 'cima'],
    [1 - y, 'baixo']
  ]
  const [perto] = distancias.toSorted((a, b) => a[0] - b[0])
  return perto![0] < 0.25 ? perto![1] : undefined
}

const lugarDoAlvo: Record<Borda | 'centro', string> = {
  esquerda: 'inset-y-0 left-0 w-1/2',
  direita: 'inset-y-0 right-0 w-1/2',
  cima: 'inset-x-0 top-0 h-1/2',
  baixo: 'inset-x-0 bottom-0 h-1/2',
  centro: 'inset-0'
}

function PainelDeGrupo({ grupo, tarefaId }: { grupo: Grupo; tarefaId: string }) {
  const { t } = useTranslation()
  const foco = useLayoutAtivo()?.foco === grupo.id
  const { mudarLayout, abrirTerminal } = app()
  const [alvo, setAlvo] = useState<Borda | 'centro' | null>(null)
  const faixa = useRef<HTMLDivElement>(null)
  const visivel = abaVisivel(grupo)
  const ehAba = (e: DragEvent) => e.dataTransfer.types.includes(TIPO_ABA)

  const soltarNaFaixa = (e: DragEvent) => {
    const abaId = e.dataTransfer.getData(TIPO_ABA)
    const orelhas = [...faixa.current!.querySelectorAll('[data-aba]')]
    const depois = orelhas.findIndex((o) => {
      const caixa = o.getBoundingClientRect()
      return e.clientX < caixa.left + caixa.width / 2
    })
    const indice = depois < 0 ? orelhas.length : depois
    mudarLayout((l) => moverAba(l, abaId, { grupoId: grupo.id, indice }))
  }

  return (
    <section
      data-grupo={grupo.id}
      onPointerDownCapture={() => mudarLayout((l) => focarGrupo(l, grupo.id))}
      className="flex min-h-0 min-w-0 flex-1 flex-col"
    >
      <div
        onDragOver={(e) => ehAba(e) && e.preventDefault()}
        onDrop={(e) => ehAba(e) && soltarNaFaixa(e)}
        className={cx(
          'flex h-[38px] shrink-0 items-center gap-1 border-b px-1.5',
          !foco && 'opacity-75'
        )}
      >
        <div ref={faixa} role="tablist" className="flex min-w-0 items-center gap-1 overflow-hidden">
          {grupo.abas.map((aba) => (
            <OrelhaDaAba key={aba.id} aba={aba} grupo={grupo} visivel={aba === visivel} />
          ))}
        </div>
        <MenuDeNovaAba grupoId={grupo.id} />
        <span className="flex-1" />
        <BotaoIcone
          nome={`${t('aba.dividirLado')} (${mostrarAtalho(atalhoDe('dividir-lado'))})`}
          onClick={() => abrirTerminal({ grupoId: grupo.id, borda: 'direita' })}
        >
          <Columns2 />
        </BotaoIcone>
        <BotaoIcone
          nome={`${t('aba.dividirBaixo')} (${mostrarAtalho(atalhoDe('dividir-baixo'))})`}
          onClick={() => abrirTerminal({ grupoId: grupo.id, borda: 'baixo' })}
        >
          <Rows2 />
        </BotaoIcone>
      </div>
      <div
        className="relative flex min-h-0 flex-1 flex-col"
        onDragOver={(e) => {
          if (ehAba(e)) {
            e.preventDefault()
            setAlvo(bordaSobOPonteiro(e, e.currentTarget.getBoundingClientRect()) ?? 'centro')
          }
        }}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setAlvo(null)}
        onDrop={(e) => {
          const abaId = e.dataTransfer.getData(TIPO_ABA)
          if (abaId && alvo) {
            mudarLayout((l) =>
              moverAba(l, abaId, {
                grupoId: grupo.id,
                ...(alvo === 'centro' ? {} : { borda: alvo })
              })
            )
          }
          setAlvo(null)
        }}
      >
        {visivel ? <Conteudo aba={visivel} tarefaId={tarefaId} /> : <GrupoVazio />}
        {alvo && (
          <div
            className={cx(
              'pointer-events-none absolute z-20 m-1 rounded-lg border-2 border-foco bg-foco/15',
              lugarDoAlvo[alvo]
            )}
          />
        )}
      </div>
    </section>
  )
}

function Conteudo({ aba, tarefaId }: { aba: Aba; tarefaId: string }): ReactNode {
  switch (aba.tipo) {
    case 'terminal':
      return <PainelTerminal key={aba.id} id={aba.id} tarefaId={tarefaId} />
    case 'arquivo':
      return <PainelArquivo key={aba.caminho} tarefaId={tarefaId} caminho={aba.caminho} />
    case 'chat':
      return <PainelChat key={aba.id} aba={aba} tarefaId={tarefaId} />
    case 'mudanca':
      return <PainelMudanca key={`${aba.contra}:${aba.caminho}`} tarefaId={tarefaId} aba={aba} />
    case 'revisao':
      return <PainelRevisao key={aba.id} tarefaId={tarefaId} />
    case 'navegador':
      return <PainelNavegador key={aba.id} aba={aba} tarefaId={tarefaId} />
    default:
      return null
  }
}

function GrupoVazio() {
  const { t } = useTranslation()
  const instalados = useApp((e) => e.instalados)
  return (
    <div className="m-auto flex flex-col items-center gap-3 text-fraco">
      <p>{t('vazio.tarefa')}</p>
      <div className="flex gap-2">
        {instalados.includes('claude') && (
          <Botao onClick={() => app().abrirChat()}>
            <MessageSquare />
            {t('chat')}
          </Botao>
        )}
        {instalados.slice(0, 2).map((id) => (
          <Botao key={id} tom="discreto" onClick={() => app().abrirTerminal({ agente: id })}>
            <Sparkles />
            {nomeDoAgente(id)}
          </Botao>
        ))}
        <Botao tom="discreto" onClick={() => app().abrirTerminal()}>
          <SquareTerminal />
          {t('aba.novoTerminal')}
        </Botao>
      </div>
    </div>
  )
}

function PainelDeDivisao({ no, tarefaId }: { no: Divisao; tarefaId: string }) {
  const caixa = useRef<HTMLDivElement>(null)
  const lado = no.direcao === 'lado'
  return (
    <div ref={caixa} className={cx('flex min-h-0 min-w-0 flex-1', !lado && 'flex-col')}>
      <div className="flex min-h-0 min-w-0" style={{ flex: `${no.parte} 1 0` }}>
        <PainelDoNo no={no.a} tarefaId={tarefaId} />
      </div>
      <Alca
        direcao={no.direcao}
        className="bg-linha"
        aoArrastar={(e) => {
          const r = caixa.current!.getBoundingClientRect()
          const parte = lado ? (e.clientX - r.left) / r.width : (e.clientY - r.top) / r.height
          app().mudarLayout((l) => redimensionar(l, no.id, parte))
        }}
      />
      <div className="flex min-h-0 min-w-0" style={{ flex: `${1 - no.parte} 1 0` }}>
        <PainelDoNo no={no.b} tarefaId={tarefaId} />
      </div>
    </div>
  )
}

function PainelDoNo({ no, tarefaId }: { no: No; tarefaId: string }): ReactNode {
  return no.tipo === 'grupo' ? (
    <PainelDeGrupo key={no.id} grupo={no} tarefaId={tarefaId} />
  ) : (
    <PainelDeDivisao key={no.id} no={no} tarefaId={tarefaId} />
  )
}

function Dormindo({ tarefaId }: { tarefaId: string }) {
  const { t } = useTranslation()
  return (
    <div className="m-auto flex max-w-sm flex-col items-center gap-3 p-6 text-center text-fraco">
      <Moon className="size-6" />
      <p>{t('tarefa.dormindo')}</p>
      <Botao onClick={() => void app().acordar(tarefaId)}>{t('tarefa.acordar')}</Botao>
    </div>
  )
}

export function Area() {
  const layout = useLayoutAtivo()
  const tarefaId = useApp((e) => e.ativa)
  const dormindo = useApp((e) => e.tarefas.find((x) => x.id === tarefaId)?.dormindo)
  if (tarefaId && dormindo) {
    return <Dormindo tarefaId={tarefaId} />
  }
  return layout && tarefaId ? <PainelDoNo no={layout.raiz} tarefaId={tarefaId} /> : null
}

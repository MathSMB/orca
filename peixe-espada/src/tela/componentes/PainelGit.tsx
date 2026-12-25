import { useVirtualizer } from '@tanstack/react-virtual'
import { ArrowDown, ArrowUp, Check, LoaderCircle, Minus, Plus, Sparkles, Undo2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Pedido } from '../../comum/contrato'
import { desenharGrafo, type Commit, type Mudanca } from '../../comum/mudancas'
import { app, mostrarErro, useApp } from '../estado'
import { corDaLetra, lerGit, operar } from '../lib/git'
import { pedir } from '../lib/sistema'
import { Botao, BotaoIcone, classeCampo, cx } from './ui'

type Contra = 'indice' | 'ultimo' | 'base'

function LinhaDeMudanca(p: { mudanca: Mudanca; contra: Contra; children?: ReactNode }) {
  const { caminho, letra, antigo } = p.mudanca
  const abrir = (previa: boolean) => app().abrirMudanca(caminho, p.contra, { previa, antigo })
  return (
    <div className="group flex h-[26px] items-center gap-1 rounded-md pr-2 hover:bg-passar">
      <button
        type="button"
        title={antigo ? `${antigo} → ${caminho}` : caminho}
        onClick={() => abrir(true)}
        onDoubleClick={() => abrir(false)}
        className="flex h-full min-w-0 flex-1 items-center gap-1.5 pl-2 text-left"
      >
        <span className={cx('truncate', letra === 'D' && 'line-through opacity-70')}>
          {caminho.split('/').at(-1)}
        </span>
        <span className="min-w-0 flex-1 truncate text-xs text-fraco">
          {caminho.split('/').slice(0, -1).join('/')}
        </span>
      </button>
      <span className="hidden items-center group-focus-within:flex group-hover:flex">
        {p.children}
      </span>
      <span className={cx('w-3 text-center font-mono text-xs', corDaLetra[letra])}>
        {letra === '?' ? 'N' : letra}
      </span>
    </div>
  )
}

/** Milhares de arquivos mudados não podem travar a tela: só o começo é desenhado. */
const LIMITE = 400

function Secao(p: {
  titulo: string
  mudancas: Mudanca[]
  contra: Contra
  acoes?: ReactNode
  porLinha?: (m: Mudanca) => ReactNode
}) {
  const { t } = useTranslation()
  return p.mudancas.length > 0 ? (
    <section aria-label={p.titulo}>
      <div className="flex h-7 items-center px-2 text-xs font-semibold">
        <span className="flex-1">
          {p.titulo} <span className="font-normal text-fraco">{p.mudancas.length}</span>
        </span>
        {p.acoes}
      </div>
      {p.mudancas.slice(0, LIMITE).map((m) => (
        <LinhaDeMudanca key={m.caminho} mudanca={m} contra={p.contra}>
          {p.porLinha?.(m)}
        </LinhaDeMudanca>
      ))}
      {p.mudancas.length > LIMITE && (
        <p className="px-2 py-1 text-xs text-fraco">
          {t('git.maisArquivos', { count: p.mudancas.length - LIMITE })}
        </p>
      )}
    </section>
  ) : null
}

function Mudancas({ tarefaId }: { tarefaId: string }) {
  const { t } = useTranslation()
  const estado = useApp((e) => e.git[tarefaId]?.estado)
  const mensagem = useApp((e) => e.mensagens[tarefaId] ?? '')
  const temClaude = useApp((e) => e.instalados.includes('claude'))
  const [ocupado, setOcupado] = useState('')
  const [descartando, setDescartando] = useState<string[] | null>(null)
  if (!estado) {
    return null
  }
  const { preparados, mudancas, conflitos, emCurso, remoto, aFrente, atras } = estado
  const escrever = (texto: string) => app().definirMensagem(tarefaId, texto)

  const rodar = async (qual: string, fazer: () => Promise<unknown>) => {
    setOcupado(qual)
    const deu = await operar(tarefaId, fazer)
    setOcupado('')
    return deu
  }
  const comCaminhos = (
    pedido: Extract<Pedido, 'git:preparar' | 'git:despreparar' | 'git:descartar'>,
    lista: Mudanca[]
  ) =>
    void rodar(pedido, () =>
      pedir(pedido, {
        tarefaId,
        // Desfazer um renomeado envolve os dois nomes.
        caminhos: lista.flatMap((m) => (m.antigo ? [m.caminho, m.antigo] : [m.caminho]))
      })
    )
  const commitar = async () => {
    if (await rodar('commit', () => pedir('git:commitar', { tarefaId, mensagem }))) {
      escrever('')
    }
  }
  const pedirMensagem = () =>
    rodar('mensagem', async () => escrever(await pedir('git:escrever-mensagem', { tarefaId })))

  const quantos = preparados.length || mudancas.length
  const nada = preparados.length + mudancas.length + conflitos.length === 0
  const girando = <LoaderCircle className="animate-spin" />
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-1.5 px-2 pb-2">
        <div className="relative">
          <textarea
            value={mensagem}
            aria-label={t('git.mensagem')}
            placeholder={t('git.mensagem')}
            onChange={(e) => escrever(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && mensagem.trim() && quantos) {
                void commitar()
              }
            }}
            className={cx(classeCampo, 'h-18 resize-none py-1.5 pr-8')}
          />
          {temClaude && (
            <BotaoIcone
              nome={t('git.escrever')}
              className="absolute top-1 right-1 size-6"
              disabled={!!ocupado || nada}
              onClick={() => void pedirMensagem()}
            >
              {ocupado === 'mensagem' ? girando : <Sparkles />}
            </BotaoIcone>
          )}
        </div>
        <div className="flex gap-1.5">
          <Botao
            className="min-w-0 flex-1"
            disabled={!!ocupado || !mensagem.trim() || quantos === 0 || conflitos.length > 0}
            onClick={() => void commitar()}
          >
            {ocupado === 'commit' && girando}
            {t('git.commitar', { count: quantos })}
          </Botao>
          <Botao
            tom="discreto"
            title={t('git.puxar')}
            aria-label={t('git.puxar')}
            disabled={!!ocupado || !remoto}
            onClick={() => void rodar('puxar', () => pedir('git:puxar', { tarefaId }))}
          >
            {ocupado === 'puxar' ? girando : <ArrowDown />}
            {atras > 0 && atras}
          </Botao>
          <Botao
            tom="discreto"
            title={t('git.enviar')}
            aria-label={t('git.enviar')}
            disabled={!!ocupado || (!!remoto && aFrente === 0)}
            onClick={() => void rodar('enviar', () => pedir('git:enviar', { tarefaId }))}
          >
            {ocupado === 'enviar' ? girando : <ArrowUp />}
            {aFrente > 0 && aFrente}
          </Botao>
        </div>
        {emCurso && (
          <div className="flex items-center gap-2 rounded-md bg-espera/10 px-2 py-1.5">
            <span className="flex-1">{t('git.emCurso', { qual: emCurso })}</span>
            <Botao
              tom="discreto"
              onClick={() => void rodar('abortar', () => pedir('git:abortar', { tarefaId }))}
            >
              {t('git.abortar')}
            </Botao>
          </div>
        )}
        {descartando && (
          <div role="alertdialog" aria-label={t('git.descartar')} className="rounded-md border p-2">
            <p className="mb-2">{t('git.descartar.certeza', { count: descartando.length })}</p>
            <div className="flex justify-end gap-2">
              <Botao tom="discreto" onClick={() => setDescartando(null)}>
                {t('cancelar')}
              </Botao>
              <Botao
                tom="perigo"
                onClick={() => {
                  const caminhos = descartando
                  setDescartando(null)
                  void rodar('descartar', () => pedir('git:descartar', { tarefaId, caminhos }))
                }}
              >
                {t('git.descartar')}
              </Botao>
            </div>
          </div>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 pb-4">
        <Secao
          titulo={t('git.conflitos')}
          mudancas={conflitos}
          contra="indice"
          porLinha={(m) => (
            <>
              {(['meu', 'deles', 'editado'] as const).map((lado) => (
                <button
                  key={lado}
                  type="button"
                  className="rounded px-1.5 text-xs hover:bg-ativo"
                  onClick={() =>
                    void rodar('resolver', () =>
                      pedir('git:resolver', { tarefaId, caminho: m.caminho, lado })
                    )
                  }
                >
                  {t(`git.lado.${lado}`)}
                </button>
              ))}
            </>
          )}
        />
        <Secao
          titulo={t('git.preparados')}
          mudancas={preparados}
          contra="ultimo"
          acoes={
            <BotaoIcone
              nome={t('git.despreparar')}
              className="size-6"
              onClick={() => comCaminhos('git:despreparar', preparados)}
            >
              <Minus />
            </BotaoIcone>
          }
          porLinha={(m) => (
            <BotaoIcone
              nome={t('git.despreparar')}
              className="size-6"
              onClick={() => comCaminhos('git:despreparar', [m])}
            >
              <Minus />
            </BotaoIcone>
          )}
        />
        <Secao
          titulo={t('git.mudancas')}
          mudancas={mudancas}
          contra="indice"
          acoes={
            <>
              <BotaoIcone
                nome={t('git.descartar')}
                className="size-6"
                onClick={() => setDescartando(mudancas.map((m) => m.caminho))}
              >
                <Undo2 />
              </BotaoIcone>
              <BotaoIcone
                nome={t('git.preparar')}
                className="size-6"
                onClick={() => comCaminhos('git:preparar', mudancas)}
              >
                <Plus />
              </BotaoIcone>
            </>
          }
          porLinha={(m) => (
            <>
              <BotaoIcone
                nome={t('git.descartar')}
                className="size-6"
                onClick={() => setDescartando([m.caminho])}
              >
                <Undo2 />
              </BotaoIcone>
              <BotaoIcone
                nome={t('git.preparar')}
                className="size-6"
                onClick={() => comCaminhos('git:preparar', [m])}
              >
                <Plus />
              </BotaoIcone>
            </>
          )}
        />
        {nada && (
          <p className="m-auto flex items-center gap-2 py-8 text-fraco [&_svg]:size-4">
            <Check />
            {t('git.nada')}
          </p>
        )}
      </div>
    </div>
  )
}

function DaTarefa({ tarefaId }: { tarefaId: string }) {
  const { t } = useTranslation()
  const estado = useApp((e) => e.git[tarefaId]?.estado)
  const [lista, setLista] = useState<Mudanca[]>()
  useEffect(() => {
    pedir('git:base', { tarefaId }).then(setLista, mostrarErro)
  }, [tarefaId, estado])
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
      {lista && lista.length > 0 && (
        <Botao className="mb-2 w-full" onClick={() => app().abrirRevisao()}>
          {t('revisao.abrir')}
        </Botao>
      )}
      {lista && <Secao titulo={t('git.tudo')} mudancas={lista} contra="base" />}
      {lista?.length === 0 && <p className="py-8 text-center text-fraco">{t('git.nada')}</p>}
    </div>
  )
}

const coresDoGrafo = ['var(--link)', 'var(--ok)', 'var(--espera)', 'var(--perigo)', 'var(--fraco)']
const PASSO = 12
const LINHA = 40

function Historico({ tarefaId }: { tarefaId: string }) {
  const { t, i18n } = useTranslation()
  const ramo = useApp((e) => e.git[tarefaId]?.estado.ramo)
  const mudou = useApp((e) => e.git[tarefaId]?.estado.aFrente)
  const [commits, setCommits] = useState<Commit[]>([])
  const [aberto, setAberto] = useState<{ hash: string; mudancas: Mudanca[] }>()
  const acabou = useRef(false)
  const rolagem = useRef<HTMLDivElement>(null)
  const grafo = useMemo(() => desenharGrafo(commits), [commits])
  const colunas = Math.min(8, Math.max(1, ...grafo.map((g) => g.largura)))
  const quando = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'short', timeStyle: 'short' })
  useEffect(() => {
    acabou.current = false
    pedir('git:historico', { tarefaId, pular: 0 }).then(setCommits, mostrarErro)
  }, [tarefaId, ramo, mudou])
  const virtual = useVirtualizer({
    count: commits.length,
    getScrollElement: () => rolagem.current,
    estimateSize: () => LINHA,
    overscan: 10
  })
  const mais = async () => {
    const e = rolagem.current!
    if (!acabou.current && e.scrollTop + e.clientHeight > e.scrollHeight - 400) {
      acabou.current = true
      const novos = await pedir('git:historico', { tarefaId, pular: commits.length }).catch(
        () => []
      )
      setCommits((antes) => [...antes, ...novos])
      acabou.current = novos.length === 0
    }
  }
  const x = (coluna: number) => 8 + Math.min(coluna, colunas - 1) * PASSO
  const cor = (coluna: number) => coresDoGrafo[coluna % coresDoGrafo.length]
  return (
    <>
      <div
        ref={rolagem}
        onScroll={() => void mais()}
        className="min-h-0 flex-1 overflow-y-auto px-2 pb-4"
      >
        <div className="relative" style={{ height: virtual.getTotalSize() }}>
          {virtual.getVirtualItems().map(({ index, start }) => {
            const commit = commits[index]!
            const ponto = grafo[index]!
            return (
              <button
                key={commit.hash}
                type="button"
                aria-expanded={aberto?.hash === commit.hash}
                onClick={() =>
                  aberto?.hash === commit.hash
                    ? setAberto(undefined)
                    : pedir('git:commit', { tarefaId, hash: commit.hash }).then(
                        (mudancas) => setAberto({ hash: commit.hash, mudancas }),
                        mostrarErro
                      )
                }
                style={{ transform: `translateY(${start}px)`, height: LINHA }}
                className={cx(
                  'absolute inset-x-0 top-0 flex items-center gap-1 rounded-md pr-2 text-left hover:bg-passar',
                  aberto?.hash === commit.hash && 'bg-ativo'
                )}
              >
                <svg
                  aria-hidden
                  width={8 + colunas * PASSO}
                  height={LINHA}
                  className="shrink-0 overflow-visible"
                  fill="none"
                  strokeWidth={1.5}
                >
                  {ponto.riscos.map(([de, para]) => (
                    <path
                      key={`${de}-${para}`}
                      stroke={cor(para)}
                      d={`M${x(de)} ${LINHA / 2}C${x(de)} ${LINHA},${x(para)} ${LINHA / 2},${x(para)} ${LINHA * 1.5}`}
                    />
                  ))}
                  <circle
                    cx={x(ponto.coluna)}
                    cy={LINHA / 2}
                    r={3.5}
                    fill={cor(ponto.coluna)}
                    stroke="var(--moldura)"
                  />
                </svg>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1">
                    <span className="truncate">{commit.titulo}</span>
                    {commit.marcas.map((m) => (
                      <span
                        key={m}
                        className="max-w-28 shrink-0 truncate rounded border px-1 text-[11px] text-fraco"
                      >
                        {m.replace('HEAD -> ', '')}
                      </span>
                    ))}
                  </span>
                  <span className="block truncate text-xs text-fraco">
                    {commit.autor} · {quando.format(commit.quando)}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
        {commits.length === 0 && (
          <p className="py-8 text-center text-fraco">{t('git.semHistorico')}</p>
        )}
      </div>
      {aberto && (
        <div className="max-h-[40%] shrink-0 overflow-y-auto border-t px-2 py-2">
          <p className="px-2 pb-1 font-mono text-xs text-fraco select-text">
            {aberto.hash.slice(0, 10)}
          </p>
          {aberto.mudancas.slice(0, LIMITE).map((m) => (
            <div key={m.caminho} className="flex h-6 items-center gap-2 px-2">
              <span className="min-w-0 flex-1 truncate" title={m.caminho}>
                {m.caminho}
              </span>
              <span className={cx('font-mono text-xs', corDaLetra[m.letra])}>{m.letra}</span>
            </div>
          ))}
        </div>
      )}
    </>
  )
}

const visoes = { mudancas: Mudancas, tarefa: DaTarefa, historico: Historico }

export function PainelGit({ tarefaId }: { tarefaId: string }) {
  const { t } = useTranslation()
  const [visao, setVisao] = useState<keyof typeof visoes>('mudancas')
  const usaGit = useApp((e) => {
    const tarefa = e.tarefas.find((x) => x.id === tarefaId)
    return e.projetos.find((p) => p.id === tarefa?.projetoId)?.git
  })
  useEffect(() => void lerGit(tarefaId), [tarefaId])
  if (!usaGit) {
    return <p className="m-auto p-4 text-center text-fraco">{t('git.semGit')}</p>
  }
  const Visao = visoes[visao]
  return (
    <>
      <div role="tablist" className="mx-2 mb-2 flex shrink-0 rounded-md bg-passar p-0.5">
        {(Object.keys(visoes) as (keyof typeof visoes)[]).map((qual) => (
          <button
            key={qual}
            type="button"
            role="tab"
            aria-selected={visao === qual}
            onClick={() => setVisao(qual)}
            className="h-6 flex-1 rounded text-xs text-fraco aria-selected:bg-fundo aria-selected:text-texto aria-selected:shadow-xs"
          >
            {t(`git.visao.${qual}`)}
          </button>
        ))}
      </div>
      <Visao tarefaId={tarefaId} />
    </>
  )
}

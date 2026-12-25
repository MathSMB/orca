import {
  Check,
  CircleDashed,
  ExternalLink,
  GitMerge,
  LoaderCircle,
  RefreshCw,
  Sparkles,
  X
} from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ErroDoApp, type Checagem, type IssueDoGitHub, type PR } from '../../comum/contrato'
import { app, mostrarErro, textoDoErro, useApp } from '../estado'
import { anotarPR } from '../lib/pr'
import { pedir } from '../lib/sistema'
import { pedirAoAgente } from '../revisao'
import { Botao, BotaoIcone, Campo, classeCampo, cx } from './ui'

const icones: Record<Checagem['situacao'], React.ReactNode> = {
  passou: <Check className="text-ok" />,
  falhou: <X className="text-perigo" />,
  rodando: <LoaderCircle className="animate-spin text-espera" />,
  pulou: <CircleDashed className="text-fraco" />
}

const abrir = (endereco: string | null) =>
  endereco && void pedir('link:abrir', { endereco }).catch(mostrarErro)

function CriarPR({ tarefaId, aoCriar }: { tarefaId: string; aoCriar: () => void }) {
  const { t } = useTranslation()
  const tarefa = useApp((e) => e.tarefas.find((x) => x.id === tarefaId)!)
  const git = useApp((e) => e.git[tarefaId]?.estado)
  const [titulo, setTitulo] = useState(tarefa.nome)
  const [texto, setTexto] = useState('')
  const [base, setBase] = useState((tarefa.base ?? 'main').replace(/^origin\//, ''))
  const [rascunho, setRascunho] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const pendentes = (git?.mudancas.length ?? 0) + (git?.preparados.length ?? 0)
  const criar = async (e: FormEvent) => {
    e.preventDefault()
    setOcupado(true)
    try {
      await pedir('git:enviar', { tarefaId })
      await pedir('github:criar', { tarefaId, titulo, texto, base, rascunho })
      aoCriar()
    } catch (erro) {
      mostrarErro(erro)
    } finally {
      setOcupado(false)
    }
  }
  return (
    <form onSubmit={(e) => void criar(e)} className="flex flex-col gap-2.5 px-3 pb-4">
      <h2 className="text-xs font-semibold">{t('github.criar')}</h2>
      {pendentes > 0 && (
        <p className="rounded-md bg-espera/10 px-2 py-1.5 text-xs">
          {t('github.semCommit', { count: pendentes })}
        </p>
      )}
      <Campo rotulo={t('github.titulo')}>
        <input
          value={titulo}
          maxLength={250}
          onChange={(e) => setTitulo(e.target.value)}
          className={classeCampo}
        />
      </Campo>
      <Campo rotulo={t('github.texto')}>
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          className={cx(classeCampo, 'h-24 resize-none py-1.5')}
        />
      </Campo>
      <Campo rotulo={t('github.base')}>
        <input value={base} onChange={(e) => setBase(e.target.value)} className={classeCampo} />
      </Campo>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={rascunho}
          onChange={(e) => setRascunho(e.target.checked)}
          className="accent-botao"
        />
        {t('github.rascunho')}
      </label>
      <Botao type="submit" disabled={ocupado || !titulo.trim() || !base.trim()}>
        {ocupado && <LoaderCircle className="animate-spin" />}
        {t('github.enviarECriar')}
      </Botao>
    </form>
  )
}

function VerPR({ pr, tarefaId, reler }: { pr: PR; tarefaId: string; reler: () => void }) {
  const { t } = useTranslation()
  const [ocupado, setOcupado] = useState('')
  const [modo, setModo] = useState<'squash' | 'merge' | 'rebase'>('squash')
  const [certeza, setCerteza] = useState(false)
  const falhas = pr.checagens.filter((c) => c.situacao === 'falhou')
  const rodar = async (qual: string, fazer: () => Promise<unknown>) => {
    setOcupado(qual)
    await fazer().catch(mostrarErro)
    setOcupado('')
  }
  const mandarFalha = (c: Checagem) =>
    rodar(c.nome, async () => {
      const registro = await pedir('github:registro', { onde: pr.onde, trabalho: c.trabalho! })
      pedirAoAgente(tarefaId, t('github.pedidoFalha', { nome: c.nome, registro }))
    })
  const mandarComentarios = () =>
    pedirAoAgente(
      tarefaId,
      [
        t('github.pedidoComentarios'),
        ...pr.comentarios.map(
          (c) => `@${c.autor}${c.caminho ? ` ${c.caminho}:${c.linha ?? '?'}` : ''}\n${c.texto}`
        )
      ].join('\n\n')
    )
  return (
    <div className="flex flex-col gap-4 px-2 pb-4">
      <section className="px-1">
        <button
          type="button"
          onClick={() => abrir(pr.endereco)}
          className="text-left font-medium hover:underline"
        >
          {pr.titulo} <span className="text-fraco">#{pr.numero}</span>
        </button>
        <p className="text-xs text-fraco">
          {t(`github.estado.${pr.estado}`)} · {pr.base}
        </p>
      </section>
      <section aria-label={t('github.checagens')}>
        <h2 className="px-1 pb-1 text-xs font-semibold">{t('github.checagens')}</h2>
        {pr.checagens.length === 0 && <p className="px-1 text-fraco">{t('github.semChecagens')}</p>}
        {pr.checagens.map((c, i) => (
          <div
            key={`${c.nome}-${i}`}
            className="flex h-7 items-center gap-2 rounded-md px-1 hover:bg-passar [&_svg]:size-3.5"
          >
            {icones[c.situacao]}
            <button
              type="button"
              className="min-w-0 flex-1 truncate text-left"
              onClick={() => abrir(c.endereco)}
            >
              {c.nome}
              <span className="sr-only"> {t(`github.situacao.${c.situacao}`)}</span>
            </button>
            {c.situacao === 'falhou' && c.trabalho && (
              <Botao
                tom="discreto"
                className="h-5 px-2 text-xs"
                disabled={!!ocupado}
                onClick={() => void mandarFalha(c)}
              >
                {ocupado === c.nome ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
                {t('github.corrigir')}
              </Botao>
            )}
          </div>
        ))}
      </section>
      {pr.comentarios.length > 0 && (
        <section aria-label={t('github.comentarios')} className="flex flex-col gap-1.5">
          <div className="flex items-center px-1">
            <h2 className="flex-1 text-xs font-semibold">{t('github.comentarios')}</h2>
            <Botao tom="discreto" className="h-5 px-2 text-xs" onClick={mandarComentarios}>
              <Sparkles />
              {t('revisao.enviar')}
            </Botao>
          </div>
          {pr.comentarios.map((c) => (
            <div key={c.id} className="rounded-md border px-2.5 py-1.5">
              <p className="truncate text-xs text-fraco">
                {c.autor}
                {c.caminho && ` · ${c.caminho}${c.linha ? `:${c.linha}` : ''}`}
              </p>
              <p className="line-clamp-6 break-words whitespace-pre-wrap select-text">{c.texto}</p>
            </div>
          ))}
        </section>
      )}
      {(pr.estado === 'aberto' || pr.estado === 'rascunho') && (
        <section className="flex flex-col gap-2 border-t px-1 pt-3">
          {pr.podeUnir === false && <p className="text-perigo">{t('github.temConflito')}</p>}
          {falhas.length > 0 && (
            <p className="text-xs text-espera">{t('github.comFalhas', { count: falhas.length })}</p>
          )}
          <select
            aria-label={t('github.modo')}
            value={modo}
            onChange={(e) => setModo(e.target.value as typeof modo)}
            className={classeCampo}
          >
            {(['squash', 'merge', 'rebase'] as const).map((m) => (
              <option key={m} value={m}>
                {t(`github.modo.${m}`)}
              </option>
            ))}
          </select>
          <Botao
            tom={certeza ? 'perigo' : 'principal'}
            disabled={!!ocupado || pr.podeUnir === false || pr.estado === 'rascunho'}
            onBlur={() => setCerteza(false)}
            onClick={() =>
              certeza
                ? void rodar('unir', async () => {
                    await pedir('github:unir', { onde: pr.onde, numero: pr.numero, modo })
                    reler()
                  })
                : setCerteza(true)
            }
          >
            {ocupado === 'unir' ? <LoaderCircle className="animate-spin" /> : <GitMerge />}
            {t(certeza ? 'github.unirCerteza' : 'github.unir', { base: pr.base })}
          </Botao>
        </section>
      )}
    </div>
  )
}

function Issues({ tarefaId }: { tarefaId: string }) {
  const { t } = useTranslation()
  const [lista, setLista] = useState<IssueDoGitHub[]>()
  const [falha, setFalha] = useState('')
  const projetoId = useApp((e) => e.tarefas.find((x) => x.id === tarefaId)?.projetoId)
  useEffect(() => {
    pedir('github:issues', { tarefaId }).then(setLista, (e: unknown) => setFalha(textoDoErro(e)))
  }, [tarefaId])
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
      {falha && <p className="px-1 py-6 text-center text-fraco">{falha}</p>}
      {lista?.length === 0 && (
        <p className="py-6 text-center text-fraco">{t('github.semIssues')}</p>
      )}
      {lista?.map((i) => (
        <div
          key={i.numero}
          className="group flex min-h-9 items-center gap-2 rounded-md px-1 hover:bg-passar"
        >
          <span className="w-9 shrink-0 text-right text-xs text-fraco">#{i.numero}</span>
          <button
            type="button"
            className="min-w-0 flex-1 truncate text-left"
            title={i.titulo}
            onClick={() => abrir(i.endereco)}
          >
            {i.titulo}
          </button>
          <Botao
            tom="discreto"
            className="h-6 px-2 text-xs opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
            onClick={() =>
              app().abrirDialogo({
                tipo: 'nova-tarefa',
                ...(projetoId ? { projetoId } : {}),
                nome: `${i.numero} ${i.titulo}`.slice(0, 80),
                pedido: t('github.pedidoIssue', { ...i })
              })
            }
          >
            {t('github.comecar')}
          </Botao>
        </div>
      ))}
    </div>
  )
}

export function PainelGitHub({ tarefaId }: { tarefaId: string }) {
  const { t } = useTranslation()
  const [visao, setVisao] = useState<'pr' | 'issues'>('pr')
  const [pr, setPr] = useState<PR | null>()
  const [falha, setFalha] = useState<{ codigo: string; texto: string }>()
  const ramo = useApp((e) => e.git[tarefaId]?.estado.ramo)
  const principal = useApp((e) => e.tarefas.find((x) => x.id === tarefaId)?.principal)
  const reler = useCallback(
    () =>
      void pedir('github:pr', { tarefaId }).then(
        (novo) => {
          setPr(novo)
          anotarPR(tarefaId, novo)
          setFalha(undefined)
        },
        (erro: unknown) =>
          setFalha({
            codigo: erro instanceof ErroDoApp ? erro.codigo : '',
            texto: textoDoErro(erro)
          })
      ),
    [tarefaId]
  )
  useEffect(reler, [reler, ramo])
  const rodando = pr?.checagens.some((c) => c.situacao === 'rodando')
  useEffect(() => {
    // Só enquanto há algo rodando e a janela está em uso: o GitHub limita as consultas por hora.
    const relogio = rodando ? setInterval(() => document.hasFocus() && reler(), 20_000) : undefined
    return () => clearInterval(relogio)
  }, [rodando, reler])
  return (
    <>
      <div className="mx-2 mb-2 flex shrink-0 items-center gap-1">
        <div role="tablist" className="flex flex-1 rounded-md bg-passar p-0.5">
          {(['pr', 'issues'] as const).map((qual) => (
            <button
              key={qual}
              type="button"
              role="tab"
              aria-selected={visao === qual}
              onClick={() => setVisao(qual)}
              className="h-6 flex-1 rounded text-xs text-fraco aria-selected:bg-fundo aria-selected:text-texto aria-selected:shadow-xs"
            >
              {t(`github.visao.${qual}`)}
            </button>
          ))}
        </div>
        <BotaoIcone nome={t('github.reler')} onClick={reler}>
          <RefreshCw />
        </BotaoIcone>
      </div>
      {visao === 'issues' ? (
        <Issues tarefaId={tarefaId} />
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          {falha ? (
            <div className="flex flex-col items-center gap-3 p-4 text-center text-fraco">
              <p>{falha.texto}</p>
              {(falha.codigo === 'programa-ausente' || falha.codigo === 'github-sem-entrar') && (
                <Botao
                  tom="discreto"
                  onClick={() =>
                    falha.codigo === 'programa-ausente'
                      ? abrir('https://cli.github.com')
                      : app().abrirTerminal({ inicial: 'gh auth login' })
                  }
                >
                  <ExternalLink />
                  {t(`github.${falha.codigo}`)}
                </Botao>
              )}
            </div>
          ) : pr ? (
            <VerPR pr={pr} tarefaId={tarefaId} reler={reler} />
          ) : pr === null ? (
            principal ? (
              <p className="p-4 text-center text-fraco">{t('github.naPrincipal')}</p>
            ) : (
              <CriarPR tarefaId={tarefaId} aoCriar={reler} />
            )
          ) : (
            <LoaderCircle className="mx-auto mt-8 size-4 animate-spin text-fraco" />
          )}
        </div>
      )}
    </>
  )
}

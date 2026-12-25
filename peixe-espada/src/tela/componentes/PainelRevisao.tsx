import { ChevronDown, ChevronRight, FileCode2, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { memo, useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { ArquivoDoRemendo, LinhaDoRemendo } from '../../comum/remendo'
import { app, mostrarErro, useApp } from '../estado'
import { pedir } from '../lib/sistema'
import {
  apagarComentario,
  comentar,
  enviarComentarios,
  useRevisao,
  type Comentario
} from '../revisao'
import { NovoComentario } from './PainelMudanca'
import { Botao, BotaoIcone, cx } from './ui'

const cores = { mais: 'bg-mais/12', menos: 'bg-menos/12', igual: '' }
const sinais = { mais: '+', menos: '−', igual: ' ' }

const Linha = memo((p: { linha: LinhaDoRemendo; aoComentar: (linha: LinhaDoRemendo) => void }) => {
  const { t } = useTranslation()
  const { linha } = p
  const numero = 'w-11 shrink-0 pr-2 text-right text-fraco select-none tabular-nums'
  return (
    <div className={cx('group/linha flex min-h-5', cores[linha.tipo])}>
      <span className={numero}>{linha.antes}</span>
      <span className={cx(numero, 'relative')}>
        {linha.depois}
        {linha.depois !== null && (
          <button
            type="button"
            tabIndex={-1}
            aria-label={`${t('revisao.comentar')}: ${linha.depois}`}
            onClick={() => p.aoComentar(linha)}
            className="absolute top-0.5 -right-1.5 hidden size-4 place-items-center rounded bg-botao text-no-botao group-hover/linha:grid [&_svg]:size-3"
          >
            <Plus />
          </button>
        )}
      </span>
      <span className="w-5 shrink-0 text-center text-fraco select-none">{sinais[linha.tipo]}</span>
      <span className="min-w-0 flex-1 break-all whitespace-pre-wrap select-text">
        {linha.texto}
      </span>
    </div>
  )
})

/** Arquivos muito mudados começam fechados: quase sempre são gerados. */
const MUITAS_LINHAS = 800

const Arquivo = memo(
  (p: { tarefaId: string; arquivo: ArquivoDoRemendo; comentarios: Comentario[] }) => {
    const { t } = useTranslation()
    const { arquivo, tarefaId } = p
    const [aberto, setAberto] = useState(arquivo.mais + arquivo.menos < MUITAS_LINHAS)
    const [comentando, setComentando] = useState<LinhaDoRemendo | null>(null)
    const Seta = aberto ? ChevronDown : ChevronRight
    const guardar = (texto: string, enviar: boolean) => {
      comentar(tarefaId, {
        caminho: arquivo.caminho,
        linha: comentando!.depois!,
        trecho: comentando!.texto,
        texto
      })
      setComentando(null)
      if (enviar) {
        enviarComentarios(tarefaId)
      }
    }
    return (
      <section
        aria-label={arquivo.caminho}
        // O navegador pula o desenho do que está fora da tela.
        className="mb-3 rounded-lg border [contain-intrinsic-size:auto_300px] [content-visibility:auto]"
      >
        <div className="sticky top-0 z-[2] flex h-9 items-center gap-2 rounded-t-lg border-b bg-moldura pr-1.5 pl-2">
          <button
            type="button"
            aria-expanded={aberto}
            onClick={() => setAberto(!aberto)}
            className="flex min-w-0 flex-1 items-center gap-1.5 text-left [&_svg]:size-3.5 [&_svg]:shrink-0"
          >
            <Seta />
            <span className={cx('truncate', arquivo.situacao === 'apagado' && 'line-through')}>
              {arquivo.antigo && <span className="text-fraco">{arquivo.antigo} → </span>}
              {arquivo.caminho}
            </span>
          </button>
          <span className="text-xs text-mais tabular-nums">+{arquivo.mais}</span>
          <span className="text-xs text-menos tabular-nums">−{arquivo.menos}</span>
          {arquivo.situacao !== 'apagado' && (
            <BotaoIcone
              nome={t('abrir')}
              className="size-6"
              onClick={() => app().abrirArquivo(arquivo.caminho)}
            >
              <FileCode2 />
            </BotaoIcone>
          )}
        </div>
        {aberto && (
          <div className="font-mono text-xs leading-5">
            {arquivo.binario && (
              <p className="px-3 py-2 font-sans text-fraco">{t('mudanca.binario')}</p>
            )}
            {arquivo.trechos.map((trecho, i) => (
              <div key={trecho[0]?.depois ?? `a${trecho[0]?.antes}`}>
                {i > 0 && <div className="h-5 border-y bg-passar" />}
                {trecho.map((linha) => (
                  <div key={`${linha.antes}-${linha.depois}`}>
                    <Linha linha={linha} aoComentar={setComentando} />
                    {p.comentarios
                      .filter((c) => linha.depois !== null && c.linha === linha.depois)
                      .map((c) => (
                        <div
                          key={c.id}
                          className="my-1.5 mr-3 ml-24 flex items-start gap-2 rounded-lg border bg-flutuante px-3 py-2 font-sans text-[13px]"
                        >
                          <p className="flex-1 whitespace-pre-wrap select-text">{c.texto}</p>
                          <BotaoIcone
                            nome={t('revisao.apagar')}
                            className="size-5"
                            onClick={() => apagarComentario(tarefaId, c.id)}
                          >
                            <Trash2 />
                          </BotaoIcone>
                        </div>
                      ))}
                    {comentando === linha && (
                      <div className="my-1.5 mr-3 ml-24 font-sans text-[13px]">
                        <NovoComentario aoSalvar={guardar} aoCancelar={() => setComentando(null)} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </section>
    )
  }
)

const nenhum: Comentario[] = []

export function PainelRevisao({ tarefaId }: { tarefaId: string }) {
  const { t } = useTranslation()
  const [arquivos, setArquivos] = useState<ArquivoDoRemendo[]>()
  const comentarios = useRevisao((e) => e.comentarios[tarefaId]) ?? nenhum
  const estado = useApp((e) => e.git[tarefaId]?.estado)
  const [desatualizada, setDesatualizada] = useState(false)
  const ler = useCallback(() => {
    pedir('git:revisao', { tarefaId }).then((novos) => {
      setArquivos(novos)
      setDesatualizada(false)
    }, mostrarErro)
  }, [tarefaId])
  useEffect(ler, [ler])
  const [visto, setVisto] = useState(estado)
  if (estado !== visto) {
    // Recarregar sozinho faria o texto pular enquanto se lê; quem decide a hora é o usuário.
    setVisto(estado)
    setDesatualizada(!!visto)
  }
  const soma = (qual: 'mais' | 'menos') => arquivos?.reduce((n, a) => n + a[qual], 0) ?? 0
  return (
    <>
      <div className="flex h-9 shrink-0 items-center gap-3 border-b px-3 text-xs">
        <span className="flex-1 text-fraco">
          {arquivos && t('revisao.arquivos', { count: arquivos.length })}{' '}
          <span className="text-mais">+{soma('mais')}</span>{' '}
          <span className="text-menos">−{soma('menos')}</span>
        </span>
        {comentarios.length > 0 && (
          <Botao className="h-6 px-2 text-xs" onClick={() => enviarComentarios(tarefaId)}>
            {t('revisao.enviarTodos', { count: comentarios.length })}
          </Botao>
        )}
        <Botao
          tom="discreto"
          className={cx('h-6 px-2 text-xs', desatualizada && 'border-espera/60')}
          onClick={ler}
        >
          <RefreshCw />
          {t(desatualizada ? 'revisao.mudou' : 'github.reler')}
        </Botao>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {arquivos?.map((a) => (
          <Arquivo
            key={a.caminho}
            tarefaId={tarefaId}
            arquivo={a}
            comentarios={comentarios.filter((c) => c.caminho === a.caminho)}
          />
        ))}
        {arquivos?.length === 0 && <p className="py-16 text-center text-fraco">{t('git.nada')}</p>}
      </div>
    </>
  )
}

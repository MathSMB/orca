import { Columns2, MessageSquarePlus, Rows3, Trash2 } from 'lucide-react'
import type * as Monaco from 'monaco-editor'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import type { Aba } from '../../comum/layout'
import { app, mostrarErro, useApp } from '../estado'
import { abrirDocumento, carregarMonaco, chave } from '../lib/documentos'
import { pedir } from '../lib/sistema'
import { apagarComentario, comentar, enviarComentarios, useRevisao } from '../revisao'
import { AvisoDeConflito, opcoesDoEditor } from './PainelArquivo'
import { Botao, BotaoIcone, classeCampo, cx } from './ui'

type Editor = Monaco.editor.ICodeEditor

/** Abre um espaço entre as linhas do editor e desenha nele com React. */
function EntreLinhas(p: { editor: Editor; linha: number; children: ReactNode }) {
  const { editor, linha } = p
  const [desenho, setDesenho] = useState<HTMLElement>()
  useEffect(() => {
    const lugar = document.createElement('div')
    const id = `peixe-${Math.random()}`
    const espaco: Monaco.editor.IViewZone = {
      afterLineNumber: linha,
      heightInPx: 60,
      domNode: document.createElement('div'),
      onDomNodeTop: (topo) => {
        lugar.style.top = `${topo}px`
      },
      onComputedHeight: (altura) => {
        // Esconder com `display` zeraria a altura medida, e o espaço nunca mais abriria.
        lugar.style.visibility = altura ? 'visible' : 'hidden'
      }
    }
    lugar.className = 'peixe-entre-linhas'
    const widget: Monaco.editor.IOverlayWidget = {
      getId: () => id,
      getDomNode: () => lugar,
      getPosition: () => null
    }
    let zona = ''
    editor.changeViewZones((z) => {
      zona = z.addZone(espaco)
    })
    editor.addOverlayWidget(widget)
    const ajustar = () => {
      const { contentLeft, contentWidth, verticalScrollbarWidth } = editor.getLayoutInfo()
      lugar.style.left = `${contentLeft}px`
      lugar.style.width = `${contentWidth - verticalScrollbarWidth}px`
      espaco.heightInPx = Math.max(20, lugar.offsetHeight)
      editor.changeViewZones((z) => z.layoutZone(zona))
    }
    const medidor = new ResizeObserver(ajustar)
    medidor.observe(lugar)
    const ouvinte = editor.onDidLayoutChange(ajustar)
    ajustar()
    // oxlint-disable-next-line react/set-state-in-effect -- o elemento só existe junto com o espaço no editor.
    setDesenho(lugar)
    return () => {
      medidor.disconnect()
      ouvinte.dispose()
      editor.removeOverlayWidget(widget)
      editor.changeViewZones((z) => z.removeZone(zona))
    }
  }, [editor, linha])
  if (!desenho) {
    return null
  }
  // O editor trataria as teclas como edição do código.
  return createPortal(
    <div className="py-1.5 pr-4 pl-1" onKeyDown={(e) => e.stopPropagation()}>
      {p.children}
    </div>,
    desenho
  )
}

export function NovoComentario(p: {
  aoSalvar: (texto: string, enviar: boolean) => void
  aoCancelar: () => void
}) {
  const { t } = useTranslation()
  const [texto, setTexto] = useState('')
  return (
    <form
      className="flex max-w-xl flex-col gap-2 rounded-lg border bg-flutuante p-2.5 shadow-sm"
      onSubmit={(e) => {
        e.preventDefault()
        p.aoSalvar(texto.trim(), false)
      }}
    >
      <textarea
        autoFocus
        value={texto}
        aria-label={t('revisao.comentario')}
        placeholder={t('revisao.dica')}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            p.aoCancelar()
          } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && texto.trim()) {
            p.aoSalvar(texto.trim(), true)
          }
        }}
        className={cx(classeCampo, 'h-16 resize-none py-1.5')}
      />
      <div className="flex flex-wrap gap-2">
        <Botao type="submit" disabled={!texto.trim()} tom="discreto">
          {t('revisao.guardar')}
        </Botao>
        <Botao disabled={!texto.trim()} onClick={() => p.aoSalvar(texto.trim(), true)}>
          {t('revisao.enviar')}
        </Botao>
        <Botao tom="discreto" className="border-0" onClick={p.aoCancelar}>
          {t('cancelar')}
        </Botao>
      </div>
    </form>
  )
}

/** Um "+" acompanha o mouse na margem; clicar nele abre um comentário para aquela linha. */
function ligarMargem(monaco: typeof Monaco, editor: Editor, aoClicar: (linha: number) => void) {
  const marca = editor.createDecorationsCollection()
  const { MouseTargetType } = monaco.editor
  const naMargem = new Set([
    MouseTargetType.GUTTER_GLYPH_MARGIN,
    MouseTargetType.GUTTER_LINE_NUMBERS,
    MouseTargetType.GUTTER_LINE_DECORATIONS
  ])
  const ouvintes = [
    editor.onMouseMove(({ target }) => {
      const linha = target.position?.lineNumber
      marca.set(
        linha
          ? [
              {
                range: new monaco.Range(linha, 1, linha, 1),
                options: { glyphMarginClassName: 'peixe-comentar' }
              }
            ]
          : []
      )
    }),
    editor.onMouseLeave(() => marca.clear()),
    editor.onMouseDown(({ target }) => {
      if (naMargem.has(target.type) && target.position) {
        aoClicar(target.position.lineNumber)
      }
    })
  ]
  return () => ouvintes.forEach((o) => o.dispose())
}

export function PainelMudanca(p: {
  tarefaId: string
  aba: Extract<Aba, { tipo: 'mudanca' }>
  /** Só quando este painel está no lugar certo do histórico de renomeações. */
  antigo?: string
}) {
  const { t } = useTranslation()
  const { tarefaId } = p
  const { caminho, contra, antigo } = p.aba
  const lugar = useRef<HTMLDivElement>(null)
  const [editor, setEditor] = useState<Monaco.editor.IStandaloneDiffEditor>()
  const [aviso, setAviso] = useState('')
  const [lados, setLados] = useState(() => localStorage.getItem('lados') !== 'nao')
  const [comentando, setComentando] = useState<number | null>(null)
  const fonte = useApp((e) => e.config.fonteTerminal)
  const todos = useRevisao((e) => e.comentarios[tarefaId])
  const comentarios = todos?.filter((c) => c.caminho === caminho) ?? []
  // Relê quando o Git muda: um commit ou um "preparar" troca o lado esquerdo.
  const estadoDoGit = useApp((e) => e.git[tarefaId]?.estado)

  useEffect(() => {
    let vivo = true
    let desligar = () => {}
    let criado: Monaco.editor.IStandaloneDiffEditor | undefined
    void carregarMonaco().then((monaco) => {
      if (!vivo) {
        return
      }
      criado = monaco.editor.createDiffEditor(lugar.current!, {
        ...opcoesDoEditor(app().config.fonteTerminal),
        glyphMargin: true,
        renderSideBySide: localStorage.getItem('lados') !== 'nao',
        renderSideBySideInlineBreakpoint: 620,
        hideUnchangedRegions: { enabled: true },
        renderOverviewRuler: false,
        originalEditable: false
      })
      desligar = ligarMargem(monaco, criado.getModifiedEditor(), setComentando)
      setEditor(criado)
    })
    return () => {
      vivo = false
      desligar()
      const modelos = criado?.getModel()
      criado?.dispose()
      modelos?.original.dispose()
      if (modelos?.modified.uri.scheme === 'peixe-indice') {
        modelos.modified.dispose()
      }
    }
  }, [])

  useEffect(() => {
    if (!editor) {
      return undefined
    }
    let vivo = true
    void (async () => {
      try {
        const [monaco, lido] = await Promise.all([
          carregarMonaco(),
          pedir('git:comparar', { tarefaId, caminho, contra, ...(antigo ? { antigo } : {}) })
        ])
        if (!vivo) {
          return
        }
        if (lido.tipo === 'binario') {
          setAviso(t('mudanca.binario'))
          return
        }
        const documento = lido.noDisco ? await abrirDocumento(tarefaId, caminho) : null
        if (!vivo) {
          return
        }
        setAviso('')
        const atuais = editor.getModel()
        const editavel = documento && 'modelo' in documento ? documento : null
        if (
          atuais?.original.getValue() === lido.antes &&
          (editavel
            ? atuais.modified === editavel.modelo
            : atuais.modified.getValue() === lido.depois)
        ) {
          return
        }
        const linguagem = editavel?.modelo.getLanguageId()
        const uri = (qual: string) =>
          monaco.Uri.from({ scheme: 'peixe-indice', path: `/${crypto.randomUUID()}/${qual}` })
        editor.setModel({
          original: monaco.editor.createModel(lido.antes, linguagem, uri(caminho)),
          modified:
            editavel?.modelo ??
            monaco.editor.createModel(lido.depois ?? '', linguagem, uri(caminho))
        })
        editor.updateOptions({ readOnly: !editavel || editavel.somenteLeitura })
        atuais?.original.dispose()
        if (atuais?.modified.uri.scheme === 'peixe-indice') {
          atuais.modified.dispose()
        }
      } catch (erro) {
        mostrarErro(erro)
      }
    })()
    return () => {
      vivo = false
    }
  }, [editor, tarefaId, caminho, contra, antigo, estadoDoGit, t])

  useEffect(() => {
    editor?.updateOptions({ fontSize: fonte, renderSideBySide: lados })
    localStorage.setItem('lados', lados ? 'sim' : 'nao')
  }, [editor, fonte, lados])

  const direito = editor?.getModifiedEditor()
  const guardar = (texto: string, enviar: boolean) => {
    const trecho = direito?.getModel()?.getLineContent(comentando!) ?? ''
    comentar(tarefaId, { caminho, linha: comentando!, trecho, texto })
    setComentando(null)
    if (enviar) {
      enviarComentarios(tarefaId)
    }
  }

  return (
    <>
      <div className="flex h-7 shrink-0 items-center gap-2 px-3 text-xs text-fraco">
        <span className="min-w-0 flex-1 truncate">
          {caminho.replaceAll('/', ' › ')} · {t(`mudanca.${contra}`)}
        </span>
        {(todos?.length ?? 0) > 0 && (
          <Botao className="h-5 px-2 text-xs" onClick={() => enviarComentarios(tarefaId)}>
            {t('revisao.enviarTodos', { count: todos!.length })}
          </Botao>
        )}
        <BotaoIcone
          nome={t('revisao.comentar')}
          className="size-6"
          onClick={() => setComentando(direito?.getPosition()?.lineNumber ?? 1)}
        >
          <MessageSquarePlus />
        </BotaoIcone>
        <BotaoIcone
          nome={t(lados ? 'mudanca.emLinha' : 'mudanca.ladoALado')}
          className="size-6"
          onClick={() => setLados(!lados)}
        >
          {lados ? <Rows3 /> : <Columns2 />}
        </BotaoIcone>
      </div>
      <AvisoDeConflito qual={chave(tarefaId, caminho)} />
      {aviso && <p className="m-auto p-6 text-fraco">{aviso}</p>}
      <div ref={lugar} className={cx('min-h-0 flex-1', aviso && 'hidden')} />
      {direito &&
        comentarios.map((c) => (
          <EntreLinhas key={c.id} editor={direito} linha={c.linha}>
            <div className="flex max-w-xl items-start gap-2 rounded-lg border bg-flutuante px-3 py-2">
              <p className="min-w-0 flex-1 whitespace-pre-wrap select-text">{c.texto}</p>
              <BotaoIcone
                nome={t('revisao.apagar')}
                className="size-5"
                onClick={() => apagarComentario(tarefaId, c.id)}
              >
                <Trash2 />
              </BotaoIcone>
            </div>
          </EntreLinhas>
        ))}
      {direito && comentando !== null && (
        <EntreLinhas key={comentando} editor={direito} linha={comentando}>
          <NovoComentario aoSalvar={guardar} aoCancelar={() => setComentando(null)} />
        </EntreLinhas>
      )}
    </>
  )
}

import { BookOpen, Code } from 'lucide-react'
import type * as Monaco from 'monaco-editor'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ErroDoApp, type Lido } from '../../comum/contrato'
import { app, mostrarErro, useApp } from '../estado'
import {
  abrirDocumento,
  carregarMonaco,
  chave,
  resolverConflito,
  revelar,
  type Documento
} from '../lib/documentos'
import { pedir } from '../lib/sistema'
import { Botao, BotaoIcone } from './ui'

export const opcoesDoEditor = (fonte: number): Monaco.editor.IEditorOptions => ({
  automaticLayout: true,
  fontFamily: "'Geist Mono', Consolas, Menlo, monospace",
  fontSize: fonte,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  smoothScrolling: true,
  padding: { top: 8, bottom: 8 },
  fixedOverflowWidgets: true,
  overviewRulerBorder: false,
  stickyScroll: { enabled: false }
})

export function AvisoDeConflito({ qual }: { qual: string }) {
  const { t } = useTranslation()
  const conflito = useApp((e) => e.documentos[qual]?.conflito)
  return conflito ? (
    <div
      role="alert"
      className="flex shrink-0 flex-wrap items-center gap-2 border-b bg-espera/10 px-3 py-1.5"
    >
      <span className="min-w-40 flex-1">{t('arquivo.conflito')}</span>
      <Botao tom="discreto" onClick={() => void resolverConflito(qual, 'disco')}>
        {t('arquivo.conflito.disco')}
      </Botao>
      <Botao tom="discreto" onClick={() => void resolverConflito(qual, 'meu')}>
        {t('arquivo.conflito.meu')}
      </Botao>
    </div>
  ) : null
}

function Editor({ documento }: { documento: Documento }) {
  const lugar = useRef<HTMLDivElement>(null)
  const fonte = useApp((e) => e.config.fonteTerminal)
  const editor = useRef<Monaco.editor.IStandaloneCodeEditor>(null)
  const qual = chave(documento.tarefaId, documento.caminho)
  useEffect(() => {
    let vivo = true
    const aoRevelar = (e: Event) =>
      (e as CustomEvent<string>).detail === qual && editor.current && revelar(qual, editor.current)
    void carregarMonaco().then((monaco) => {
      if (!vivo) {
        return
      }
      const novo = monaco.editor.create(lugar.current!, {
        ...opcoesDoEditor(app().config.fonteTerminal),
        model: documento.modelo,
        readOnly: documento.somenteLeitura
      })
      editor.current = novo
      if (documento.vista) {
        novo.restoreViewState(documento.vista)
      }
      if (!revelar(qual, novo)) {
        novo.focus()
      }
    })
    window.addEventListener('peixe-revelar', aoRevelar)
    return () => {
      vivo = false
      window.removeEventListener('peixe-revelar', aoRevelar)
      documento.vista = editor.current?.saveViewState() ?? documento.vista
      editor.current?.dispose()
      editor.current = null
    }
  }, [documento, qual])
  useEffect(() => editor.current?.updateOptions({ fontSize: fonte }), [fonte])
  return <div ref={lugar} className="min-h-0 flex-1" />
}

const partes = {
  a: ({ href, children }: { href?: string; children?: ReactNode }) => (
    <a
      href={href}
      onClick={(e) => {
        e.preventDefault()
        if (href && /^[a-z]+:/i.test(href)) {
          pedir('link:abrir', { endereco: href }).catch(mostrarErro)
        }
      }}
    >
      {children}
    </a>
  )
}

function LeituraDeMarkdown({ documento }: { documento: Documento }) {
  const [texto, setTexto] = useState(() => documento.modelo.getValue())
  useEffect(() => {
    const ouvinte = documento.modelo.onDidChangeContent(() => setTexto(documento.modelo.getValue()))
    return () => ouvinte.dispose()
  }, [documento])
  return (
    <div className="min-h-0 flex-1 overflow-y-auto select-text">
      <article className="markdown mx-auto max-w-3xl px-8 py-6">
        <Markdown remarkPlugins={[remarkGfm]} components={partes}>
          {texto}
        </Markdown>
      </article>
    </div>
  )
}

export function PainelArquivo({ tarefaId, caminho }: { tarefaId: string; caminho: string }) {
  const { t } = useTranslation()
  const [aberto, setAberto] = useState<Documento | Exclude<Lido, { tipo: 'texto' }>>()
  const [falha, setFalha] = useState('')
  const [lendo, setLendo] = useState(false)
  const qual = chave(tarefaId, caminho)
  useEffect(() => {
    let vivo = true
    abrirDocumento(tarefaId, caminho).then(
      (novo) => vivo && setAberto(novo),
      (erro: unknown) =>
        vivo &&
        setFalha(
          erro instanceof ErroDoApp
            ? t(`erro.${erro.codigo}`, { detalhe: erro.detalhe })
            : String(erro)
        )
    )
    return () => {
      vivo = false
    }
  }, [tarefaId, caminho, t])

  if (falha) {
    return <p className="m-auto p-6 text-center text-fraco">{falha}</p>
  }
  if (!aberto) {
    return null
  }
  if ('tipo' in aberto) {
    return aberto.tipo === 'imagem' ? (
      <div className="grid min-h-0 flex-1 place-items-center overflow-auto p-6">
        <img src={aberto.endereco} alt={caminho} className="max-h-full max-w-full object-contain" />
      </div>
    ) : (
      <div className="m-auto flex flex-col items-center gap-3 text-fraco">
        <p>{t('arquivo.semVisao')}</p>
        <Botao
          tom="discreto"
          onClick={() => void pedir('arquivo:mostrar', { tarefaId, caminho }).catch(mostrarErro)}
        >
          {t('tarefa.mostrar')}
        </Botao>
      </div>
    )
  }
  const markdown = /\.(md|markdown|mdx)$/i.test(caminho)
  return (
    <>
      <div className="flex h-7 shrink-0 items-center gap-2 px-3 text-xs text-fraco">
        <span className="min-w-0 flex-1 truncate">{caminho.replaceAll('/', ' › ')}</span>
        {aberto.somenteLeitura && <span>{t('arquivo.somenteLeitura')}</span>}
        {markdown && (
          <BotaoIcone
            nome={t(lendo ? 'arquivo.editar' : 'arquivo.lerMarkdown')}
            className="size-6"
            onClick={() => setLendo(!lendo)}
          >
            {lendo ? <Code /> : <BookOpen />}
          </BotaoIcone>
        )}
      </div>
      <AvisoDeConflito qual={qual} />
      {markdown && lendo ? (
        <LeituraDeMarkdown documento={aberto} />
      ) : (
        <Editor key={qual} documento={aberto} />
      )}
    </>
  )
}

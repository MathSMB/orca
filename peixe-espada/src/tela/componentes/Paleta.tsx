import { Command, FileCode2, GitBranch } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { filtrar, pontuar } from '../../comum/fuzzy'
import { todasAsAbas } from '../../comum/layout'
import { app, mostrarErro, useApp } from '../estado'
import { atalhoDe, comandos, mostrarAtalho, tarefasEmOrdem } from '../lib/comandos'
import { pedir } from '../lib/sistema'
import { cx } from './ui'

interface Opcao {
  id: string
  icone: ReactNode
  nome: string
  detalhe?: string
  fazer: () => void
}

/** `arquivos`: só arquivos (Ctrl+P). `tudo`: comandos e tarefas primeiro, depois arquivos. */
export function Paleta({ modo }: { modo: 'arquivos' | 'tudo' }) {
  const { t } = useTranslation()
  const tarefaId = useApp((e) => e.ativa)
  const [texto, setTexto] = useState('')
  const [arquivos, setArquivos] = useState<string[]>()
  // Quem digita rápido aperta Enter antes de a lista chegar; o pedido fica valendo.
  const [comPressa, setComPressa] = useState(false)
  const [marcada, setMarcada] = useState(0)
  const fechar = () => app().abrirDialogo(null)

  useEffect(() => {
    if (tarefaId) {
      pedir('arquivo:todos', { tarefaId }).then(setArquivos, mostrarErro)
    }
  }, [tarefaId])

  const opcoes = useMemo((): Opcao[] => {
    // "arquivo.ts:12" abre na linha 12.
    const [, nome = '', linha] = /^(.*?)(?::(\d+))?:?$/.exec(texto.trim()) ?? []
    const abertas =
      (tarefaId && app().layouts[tarefaId] && todasAsAbas(app().layouts[tarefaId]!)) || []
    const recentes = abertas.flatMap((a) => (a.tipo === 'arquivo' ? [a.caminho] : []))
    const achados = nome
      ? filtrar(arquivos ?? [], nome, modo === 'tudo' ? 20 : 60)
      : modo === 'arquivos'
        ? [...new Set([...recentes, ...(arquivos ?? [])])].slice(0, 60)
        : []
    const deArquivo = achados.map((caminho) => ({
      id: `a:${caminho}`,
      icone: <FileCode2 />,
      nome: caminho.split('/').at(-1)!,
      detalhe: caminho.split('/').slice(0, -1).join('/'),
      fazer: () => app().abrirArquivo(caminho, linha ? { linha: Number(linha) } : {})
    }))
    if (modo === 'arquivos') {
      return deArquivo
    }
    const busca = texto.toLowerCase().replace(/\s+/g, '')
    const nomeDoProjeto = (id: string) => app().projetos.find((p) => p.id === id)?.nome ?? ''
    const outras = [
      ...tarefasEmOrdem().map((x) => ({
        id: `t:${x.id}`,
        icone: <GitBranch />,
        nome: x.principal ? nomeDoProjeto(x.projetoId) : x.nome,
        detalhe: x.principal ? t('tarefa.principal') : nomeDoProjeto(x.projetoId),
        fazer: () => app().ativar(x.id)
      })),
      ...comandos
        .filter((c) => c.id !== 'paleta')
        .map((c) => ({
          id: `c:${c.id}`,
          icone: <Command />,
          nome: t(c.nome),
          detalhe: mostrarAtalho(atalhoDe(c.id)),
          fazer: c.fazer
        }))
    ]
      .map((o) => ({ o, pontos: pontuar(o.nome.normalize('NFD').replace(/\p{M}/gu, ''), busca) }))
      .filter(({ pontos }) => pontos > 0)
    return [
      ...(busca ? outras.toSorted((a, b) => b.pontos - a.pontos) : outras).map(({ o }) => o),
      ...deArquivo
    ]
  }, [texto, arquivos, modo, tarefaId, t])

  const usar = (opcao: Opcao | undefined) => {
    fechar()
    // Depois de fechar, para o foco ficar com o que a opção abrir.
    setTimeout(() => opcao?.fazer())
  }
  useEffect(() => {
    if (comPressa && arquivos) {
      usar(opcoes[0])
    }
  })
  const titulo = t(modo === 'arquivos' ? 'paleta.arquivos' : 'paleta.tudo')

  return (
    <Dialog.Root open onOpenChange={(aberta) => !aberta && fechar()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/30" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-[12%] left-1/2 z-40 flex max-h-[60vh] w-[600px] max-w-[92vw] -translate-x-1/2 flex-col overflow-hidden rounded-xl border bg-flutuante shadow-2xl outline-none"
        >
          <Dialog.Title className="sr-only">{titulo}</Dialog.Title>
          <input
            autoFocus
            role="combobox"
            aria-expanded
            aria-controls="paleta-lista"
            aria-activedescendant={`paleta-${marcada}`}
            aria-label={titulo}
            value={texto}
            placeholder={titulo}
            onChange={(e) => {
              setTexto(e.target.value)
              setMarcada(0)
            }}
            onKeyDown={(e) => {
              const passo = { ArrowDown: 1, ArrowUp: -1 }[e.key]
              if (passo) {
                e.preventDefault()
                const nova = Math.min(opcoes.length - 1, Math.max(0, marcada + passo))
                setMarcada(nova)
                document.getElementById(`paleta-${nova}`)?.scrollIntoView({ block: 'nearest' })
              } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault()
                if (arquivos || opcoes[marcada]) {
                  usar(opcoes[marcada])
                } else {
                  setComPressa(true)
                }
              }
            }}
            className="h-11 shrink-0 border-b bg-transparent px-4 text-sm outline-none select-text placeholder:text-fraco focus-visible:outline-none"
          />
          <ul
            id="paleta-lista"
            role="listbox"
            aria-label={titulo}
            className="overflow-y-auto p-1.5"
          >
            {opcoes.map((o, i) => (
              <li
                key={o.id}
                id={`paleta-${i}`}
                role="option"
                aria-selected={i === marcada}
                onPointerMove={() => setMarcada(i)}
                onClick={() => usar(o)}
                className={cx(
                  'flex h-8 items-center gap-2.5 rounded-md px-2.5 [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-fraco',
                  i === marcada && 'bg-ativo'
                )}
              >
                {o.icone}
                <span className="shrink-0">{o.nome}</span>
                <span className="min-w-0 flex-1 truncate text-right text-xs text-fraco">
                  {o.detalhe}
                </span>
              </li>
            ))}
            {arquivos && opcoes.length === 0 && (
              <li className="px-3 py-4 text-center text-fraco">{t('paleta.nada')}</li>
            )}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

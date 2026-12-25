import { useVirtualizer } from '@tanstack/react-virtual'
import {
  ChevronDown,
  ChevronRight,
  Copy,
  FilePlus,
  FolderOpen,
  FolderPlus,
  SquarePen,
  Trash2
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  alternarPasta,
  iniciarArvore,
  juntar,
  linhasVisiveis,
  mexer,
  pastaDe,
  useArvore,
  type LinhaDaArvore
} from '../arvore'
import { app, mostrarErro, useApp } from '../estado'
import { TIPO_ARQUIVO } from '../lib/arrastar'
import { mandar, pedir } from '../lib/sistema'
import { BotaoIcone, cx, ItemDeContexto, MenuDeContexto, SeparadorDeContexto } from './ui'

const ALTURA = 24
/** O menu devolve o foco ao fechar; esperar evita que ele tire o foco do campo de nome. */
const DEPOIS_DO_MENU = 60
type Edicao = { tipo: 'renomear'; caminho: string } | { tipo: 'arquivo' | 'pasta'; em: string }

function CampoDeNome(p: { inicial: string; aoTerminar: (nome: string | null) => void }) {
  const { t } = useTranslation()
  const fim = useRef(false)
  const terminar = (nome: string | null) => {
    if (!fim.current) {
      fim.current = true
      p.aoTerminar(nome?.trim() || null)
    }
  }
  return (
    <input
      autoFocus
      defaultValue={p.inicial}
      aria-label={t('nome')}
      onFocus={(e) => {
        const ponto = p.inicial.lastIndexOf('.')
        e.target.setSelectionRange(0, ponto > 0 ? ponto : p.inicial.length)
      }}
      onBlur={(e) => terminar(e.target.value)}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Enter' || e.key === 'Escape') {
          terminar(e.key === 'Enter' ? e.currentTarget.value : null)
        }
      }}
      className="h-5 min-w-0 flex-1 rounded border border-foco bg-fundo px-1 outline-none select-text"
    />
  )
}

export function Explorador({ tarefaId }: { tarefaId: string }) {
  const { t } = useTranslation()
  const arvore = useArvore((e) => e.porTarefa[tarefaId])
  const cores = useApp((e) => e.git[tarefaId]?.cores)
  const [escolhido, setEscolhido] = useState('')
  const [edicao, setEdicao] = useState<Edicao | null>(null)
  const rolagem = useRef<HTMLDivElement>(null)
  useEffect(() => iniciarArvore(tarefaId), [tarefaId])

  const linhas = useMemo(() => (arvore ? linhasVisiveis(arvore) : []), [arvore])
  // Criar mostra uma linha a mais, logo abaixo da pasta que vai receber o item.
  const nova = edicao && edicao.tipo !== 'renomear' ? edicao : null
  const posicao = nova ? linhas.findIndex((l) => l.caminho === nova.em) + 1 : -1
  const total = linhas.length + (nova ? 1 : 0)
  const virtual = useVirtualizer({
    count: total,
    getScrollElement: () => rolagem.current,
    estimateSize: () => ALTURA,
    overscan: 12
  })

  const pastaEscolhida = () => {
    const linha = linhas.find((l) => l.caminho === escolhido)
    return linha ? (linha.pasta ? linha.caminho : pastaDe(linha.caminho)) : ''
  }
  const comecarNovo = (tipo: 'arquivo' | 'pasta', em = pastaEscolhida(), espera = 0) => {
    if (em) {
      alternarPasta(tarefaId, em, true)
    }
    if (espera) {
      setTimeout(() => setEdicao({ tipo, em }), espera)
    } else {
      setEdicao({ tipo, em })
    }
  }
  const criar = async (nome: string | null) => {
    setEdicao(null)
    if (nome && nova) {
      const caminho = juntar(nova.em, nome.replaceAll('\\', '/'))
      const pasta = nova.tipo === 'pasta'
      const deu = await mexer(
        () => pedir('arquivo:criar', { tarefaId, caminho, pasta }),
        [tarefaId, nova.em]
      )
      if (deu && !pasta) {
        app().abrirArquivo(caminho)
      }
    }
  }
  const renomear = async (de: string, nome: string | null) => {
    setEdicao(null)
    const para = nome && juntar(pastaDe(de), nome)
    if (para && para !== de) {
      const deu = await mexer(
        () => pedir('arquivo:renomear', { tarefaId, de, para }),
        [tarefaId, pastaDe(de)]
      )
      if (deu) {
        app().aoRenomear(tarefaId, de, para)
      }
    }
  }
  const apagar = (caminho: string) =>
    mexer(() => pedir('arquivo:apagar', { tarefaId, caminho }), [tarefaId, pastaDe(caminho)])
  const mover = async (de: string, pasta: string) => {
    const para = juntar(pasta, de.split('/').at(-1)!)
    if (para !== de && !`${pasta}/`.startsWith(`${de}/`)) {
      const deu = await mexer(
        () => pedir('arquivo:renomear', { tarefaId, de, para }),
        [tarefaId, pastaDe(de)],
        [tarefaId, pasta]
      )
      if (deu) {
        app().aoRenomear(tarefaId, de, para)
      }
    }
  }
  const usar = (linha: LinhaDaArvore, firme = false) => {
    setEscolhido(linha.caminho)
    if (linha.pasta) {
      alternarPasta(tarefaId, linha.caminho)
    } else {
      app().abrirArquivo(linha.caminho, { previa: !firme })
    }
  }

  const aoTeclar = (e: React.KeyboardEvent) => {
    const i = linhas.findIndex((l) => l.caminho === escolhido)
    const linha = linhas[i]
    const ir = (indice: number) => {
      const alvo = linhas[Math.min(linhas.length - 1, Math.max(0, indice))]
      if (alvo) {
        setEscolhido(alvo.caminho)
        virtual.scrollToIndex(linhas.indexOf(alvo))
      }
    }
    const acoes: Record<string, () => void> = {
      ArrowDown: () => ir(i + 1),
      ArrowUp: () => ir(i - 1),
      ArrowRight: () => linha?.pasta && alternarPasta(tarefaId, linha.caminho, true),
      ArrowLeft: () =>
        linha?.pasta && arvore?.abertas[linha.caminho]
          ? alternarPasta(tarefaId, linha.caminho, false)
          : ir(linhas.findIndex((l) => l.caminho === pastaDe(escolhido))),
      Enter: () => linha && usar(linha, true),
      F2: () => linha && setEdicao({ tipo: 'renomear', caminho: linha.caminho }),
      Delete: () => linha && void apagar(linha.caminho)
    }
    const acao = acoes[e.key]
    if (acao && !edicao) {
      e.preventDefault()
      acao()
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-8 items-center gap-0.5 px-2">
        <span className="flex-1 truncate px-1 text-xs font-semibold">{t('arquivos')}</span>
        <BotaoIcone nome={t('arquivo.novo')} onClick={() => comecarNovo('arquivo')}>
          <FilePlus />
        </BotaoIcone>
        <BotaoIcone nome={t('arquivo.novaPasta')} onClick={() => comecarNovo('pasta')}>
          <FolderPlus />
        </BotaoIcone>
      </div>
      <div
        ref={rolagem}
        role="tree"
        tabIndex={0}
        aria-label={t('arquivos')}
        aria-activedescendant={escolhido ? `arvore-${escolhido}` : undefined}
        onKeyDown={aoTeclar}
        className="min-h-0 flex-1 overflow-y-auto px-2 pb-4 outline-none"
        onDragOver={(e) => e.dataTransfer.types.includes(TIPO_ARQUIVO) && e.preventDefault()}
        onDrop={(e) => void mover(e.dataTransfer.getData(TIPO_ARQUIVO), '')}
      >
        <div className="relative" style={{ height: virtual.getTotalSize() }}>
          {virtual.getVirtualItems().map(({ index, start }) => {
            const estilo = { transform: `translateY(${start}px)`, height: ALTURA }
            const base = 'absolute inset-x-0 top-0 flex items-center gap-1 rounded-md pr-2'
            if (nova && index === posicao) {
              const nivel = nova.em ? nova.em.split('/').length : 0
              return (
                <div
                  key="novo"
                  className={base}
                  style={{ ...estilo, paddingLeft: 22 + nivel * 12 }}
                >
                  <CampoDeNome inicial="" aoTerminar={(nome) => void criar(nome)} />
                </div>
              )
            }
            const linha = linhas[nova && index > posicao ? index - 1 : index]
            if (!linha) {
              return null
            }
            const { caminho } = linha
            const aberta = !!arvore?.abertas[caminho]
            const Seta = aberta ? ChevronDown : ChevronRight
            return (
              <MenuDeContexto
                key={caminho}
                itens={
                  <>
                    <ItemDeContexto
                      onSelect={() =>
                        comecarNovo(
                          'arquivo',
                          linha.pasta ? caminho : pastaDe(caminho),
                          DEPOIS_DO_MENU
                        )
                      }
                    >
                      <FilePlus />
                      {t('arquivo.novo')}
                    </ItemDeContexto>
                    <ItemDeContexto
                      onSelect={() =>
                        comecarNovo(
                          'pasta',
                          linha.pasta ? caminho : pastaDe(caminho),
                          DEPOIS_DO_MENU
                        )
                      }
                    >
                      <FolderPlus />
                      {t('arquivo.novaPasta')}
                    </ItemDeContexto>
                    <SeparadorDeContexto />
                    <ItemDeContexto
                      atalho="F2"
                      onSelect={() =>
                        setTimeout(() => setEdicao({ tipo: 'renomear', caminho }), DEPOIS_DO_MENU)
                      }
                    >
                      <SquarePen />
                      {t('renomear')}
                    </ItemDeContexto>
                    <ItemDeContexto onSelect={() => mandar('area:gravar', { texto: caminho })}>
                      <Copy />
                      {t('tarefa.copiar')}
                    </ItemDeContexto>
                    <ItemDeContexto
                      onSelect={() =>
                        void pedir('arquivo:mostrar', { tarefaId, caminho }).catch(mostrarErro)
                      }
                    >
                      <FolderOpen />
                      {t('tarefa.mostrar')}
                    </ItemDeContexto>
                    <SeparadorDeContexto />
                    <ItemDeContexto perigo atalho="Del" onSelect={() => void apagar(caminho)}>
                      <Trash2 />
                      {t('arquivo.apagar')}
                    </ItemDeContexto>
                  </>
                }
              >
                <div
                  id={`arvore-${caminho}`}
                  role="treeitem"
                  aria-level={linha.nivel + 1}
                  aria-selected={escolhido === caminho}
                  {...(linha.pasta ? { 'aria-expanded': aberta } : {})}
                  draggable={!edicao}
                  onDragStart={(e) => e.dataTransfer.setData(TIPO_ARQUIVO, caminho)}
                  onDragOver={(e) => linha.pasta && e.preventDefault()}
                  onDrop={(e) => {
                    if (linha.pasta) {
                      e.stopPropagation()
                      void mover(e.dataTransfer.getData(TIPO_ARQUIVO), caminho)
                    }
                  }}
                  onClick={() => usar(linha)}
                  onDoubleClick={() => !linha.pasta && usar(linha, true)}
                  className={cx(
                    base,
                    'hover:bg-passar',
                    escolhido === caminho && 'bg-ativo hover:bg-ativo'
                  )}
                  style={{ ...estilo, paddingLeft: 4 + linha.nivel * 12 }}
                >
                  {linha.pasta ? (
                    <Seta className="size-3.5 shrink-0 text-fraco" />
                  ) : (
                    <span className="w-3.5 shrink-0" />
                  )}
                  {edicao?.tipo === 'renomear' && edicao.caminho === caminho ? (
                    <CampoDeNome
                      inicial={linha.nome}
                      aoTerminar={(nome) => void renomear(caminho, nome)}
                    />
                  ) : (
                    <span className={cx('truncate', cores?.[caminho])}>{linha.nome}</span>
                  )}
                </div>
              </MenuDeContexto>
            )
          })}
        </div>
      </div>
    </div>
  )
}

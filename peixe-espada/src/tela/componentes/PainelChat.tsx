import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  LoaderCircle,
  Square,
  SquareTerminal
} from 'lucide-react'
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { modos, type Conversa, type Item, type PedidoDePermissao } from '../../comum/chat'
import { descreverPasso } from '../../comum/agentes'
import { filtrar } from '../../comum/fuzzy'
import type { Aba } from '../../comum/layout'
import { abrirChat, definirRascunho, enviarNoChat, trocarFormato, useChats } from '../chats'
import { app, mostrarErro } from '../estado'
import { textoSolto, TIPO_ARQUIVO } from '../lib/arrastar'
import { caminhoDoArquivo, pedir } from '../lib/sistema'
import { Texto } from './Texto'
import { Botao, BotaoIcone, classeCampo, cx } from './ui'

type Ferramenta = Extract<Item, { tipo: 'ferramenta' }>
const escrito = (v: unknown): string => (typeof v === 'string' ? v : '')

/** Edição vira antes e depois; o resto mostra o que foi pedido. */
function Entrada({ nome, entrada }: { nome: string; entrada: Record<string, unknown> }) {
  const antes = escrito(entrada.old_string)
  const depois = escrito(entrada.new_string) || (nome === 'Write' ? escrito(entrada.content) : '')
  if (antes || depois) {
    return (
      <div className="overflow-x-auto font-mono text-xs leading-5 whitespace-pre">
        {antes && <div className="bg-menos/12 px-3 py-1">{antes}</div>}
        {depois && <div className="bg-mais/12 px-3 py-1">{depois.slice(0, 6000)}</div>}
      </div>
    )
  }
  const comando = escrito(entrada.command)
  return (
    <pre className="overflow-x-auto px-3 py-2 font-mono text-xs whitespace-pre-wrap">
      {comando || JSON.stringify(entrada, null, 2)}
    </pre>
  )
}

function CartaoDeFerramenta({ item }: { item: Ferramenta }) {
  const { t } = useTranslation()
  const [aberto, setAberto] = useState(false)
  const pronta = item.resultado !== undefined
  return (
    <div className="rounded-lg border">
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto(!aberto)}
        className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-fraco hover:bg-passar [&_svg]:size-3.5"
      >
        {pronta ? (
          <ChevronRight className={cx('shrink-0 transition-transform', aberto && 'rotate-90')} />
        ) : (
          <LoaderCircle className="shrink-0 animate-spin" />
        )}
        <span className="min-w-0 flex-1 truncate">{descreverPasso(item.nome, item.entrada)}</span>
        {item.falhou && <span className="text-xs text-perigo">{t('chat.falhou')}</span>}
      </button>
      {aberto && (
        <div className="border-t select-text">
          <Entrada nome={item.nome} entrada={item.entrada} />
          {item.resultado && (
            <pre className="max-h-72 overflow-auto border-t px-3 py-2 font-mono text-xs whitespace-pre-wrap text-fraco">
              {item.resultado}
            </pre>
          )}
        </div>
      )}
    </div>
  )
}

const Linha = memo(({ item }: { item: Item }) => {
  switch (item.tipo) {
    case 'usuario':
      return (
        <div className="ml-auto max-w-[85%] rounded-2xl bg-ativo px-3.5 py-2 break-words whitespace-pre-wrap select-text">
          {item.texto}
        </div>
      )
    case 'texto':
      return (
        <div className="markdown min-w-0 break-words select-text">
          <Texto texto={item.texto} />
        </div>
      )
    case 'ferramenta':
      return <CartaoDeFerramenta item={item} />
    default:
      return (
        <p className="rounded-lg bg-perigo/8 px-3 py-2 break-words whitespace-pre-wrap text-perigo select-text">
          {item.texto}
        </p>
      )
  }
})

interface Pergunta {
  question: string
  header?: string
  multiSelect?: boolean
  options?: { label: string; description?: string }[]
}

function Perguntas({ id, permissao }: { id: string; permissao: PedidoDePermissao }) {
  const { t } = useTranslation()
  const perguntas = (permissao.entrada.questions ?? []) as Pergunta[]
  const [respostas, setRespostas] = useState<Record<string, string>>({})
  const marcar = (p: Pergunta, opcao: string) =>
    setRespostas((antes) => {
      const atuais = antes[p.question]?.split(', ').filter(Boolean) ?? []
      const novas = p.multiSelect
        ? atuais.includes(opcao)
          ? atuais.filter((a) => a !== opcao)
          : [...atuais, opcao]
        : [opcao]
      return { ...antes, [p.question]: novas.join(', ') }
    })
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        pedir('chat:responder', { id, pedidoId: permissao.id, permitir: true, respostas }).catch(
          mostrarErro
        )
      }}
    >
      {perguntas.map((p) => (
        <fieldset key={p.question} className="flex flex-col gap-1.5">
          <legend className="mb-1.5 font-medium">{p.question}</legend>
          {p.options?.map((o) => {
            const marcada = respostas[p.question]?.split(', ').includes(o.label)
            return (
              <button
                key={o.label}
                type="button"
                aria-pressed={marcada}
                onClick={() => marcar(p, o.label)}
                className={cx(
                  'rounded-md border px-3 py-1.5 text-left hover:bg-passar',
                  marcada && 'border-foco bg-ativo'
                )}
              >
                {o.label}
                {o.description && <span className="block text-xs text-fraco">{o.description}</span>}
              </button>
            )
          })}
          <input
            placeholder={t('chat.outra')}
            aria-label={`${t('chat.outra')}: ${p.question}`}
            onChange={(e) => setRespostas((antes) => ({ ...antes, [p.question]: e.target.value }))}
            className={classeCampo}
          />
        </fieldset>
      ))}
      <Botao
        type="submit"
        className="self-start"
        disabled={perguntas.some((p) => !respostas[p.question]?.trim())}
      >
        {t('chat.responder')}
      </Botao>
    </form>
  )
}

function Permissao({ id, permissao }: { id: string; permissao: PedidoDePermissao }) {
  const { t } = useTranslation()
  const responder = (permitir: boolean, sempre = false) =>
    pedir('chat:responder', { id, pedidoId: permissao.id, permitir, sempre }).catch(mostrarErro)
  const { ferramenta, entrada, descricao, sugestoes } = permissao
  const plano = ferramenta === 'ExitPlanMode' ? escrito(entrada.plan) : ''
  return (
    <div
      role="group"
      aria-label={t('chat.pergunta', { ferramenta })}
      className="rounded-xl border border-espera/50 bg-espera/6 p-3"
    >
      {ferramenta === 'AskUserQuestion' ? (
        <Perguntas id={id} permissao={permissao} />
      ) : (
        <>
          <p className="mb-2 font-medium">
            {t('chat.pergunta', { ferramenta })}
            {descricao && <span className="font-normal text-fraco"> · {descricao}</span>}
          </p>
          <div className="mb-3 max-h-80 overflow-auto rounded-md border bg-fundo select-text">
            {plano ? (
              <div className="markdown px-4 py-3">
                <Texto texto={plano} />
              </div>
            ) : (
              <Entrada nome={ferramenta} entrada={entrada} />
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Botao onClick={() => void responder(true)}>{t('chat.permitir')}</Botao>
            {sugestoes.length > 0 && (
              <Botao tom="discreto" onClick={() => void responder(true, true)}>
                {t('chat.sempre')}
              </Botao>
            )}
            <Botao tom="discreto" onClick={() => void responder(false)}>
              {t('chat.negar')}
            </Botao>
          </div>
        </>
      )}
    </div>
  )
}

interface Sugestao {
  texto: string
  detalhe: string
}

function Compositor({
  id,
  tarefaId,
  conversa
}: {
  id: string
  tarefaId: string
  conversa: Conversa
}) {
  const { t } = useTranslation()
  const texto = useChats((e) => e.rascunhos[id] ?? '')
  const campo = useRef<HTMLTextAreaElement>(null)
  const [cursor, setCursor] = useState(0)
  const [arquivos, setArquivos] = useState<string[]>([])
  const [marcada, setMarcada] = useState(0)
  const [semSugestao, setSemSugestao] = useState(false)
  const trabalhando = conversa.estado === 'trabalhando'

  // O que está sendo digitado logo antes do cursor: "@bot" ou, no começo, "/com".
  const gatilho = /(?:^(\/)|(?:^|\s)(@))([^\s]*)$/.exec(texto.slice(0, cursor))
  const tipo = gatilho?.[1] ?? gatilho?.[2]
  const procurado = gatilho?.[3] ?? ''
  const citando = tipo === '@'
  useEffect(() => {
    if (citando) {
      pedir('arquivo:todos', { tarefaId }).then(setArquivos, () => {})
    }
  }, [citando, tarefaId])
  const sugestoes = useMemo((): Sugestao[] => {
    if (tipo === '@') {
      return filtrar(arquivos, procurado, 8).map((c) => ({ texto: `@${c}`, detalhe: '' }))
    }
    return tipo === '/'
      ? conversa.comandos
          .filter((c) => c.nome.toLowerCase().includes(procurado.toLowerCase()))
          .slice(0, 8)
          .map((c) => ({ texto: `/${c.nome}`, detalhe: c.descricao }))
      : []
  }, [tipo, procurado, arquivos, conversa.comandos])
  const abertas = sugestoes.length > 0 && !semSugestao

  useLayoutEffect(() => {
    const e = campo.current!
    e.style.height = 'auto'
    e.style.height = `${Math.min(e.scrollHeight, 240)}px`
  }, [texto])
  useEffect(() => campo.current?.focus(), [id])

  const escrever = (novo: string, posicao = novo.length) => {
    definirRascunho(id, novo)
    setCursor(posicao)
    setMarcada(0)
    setSemSugestao(false)
  }
  const inserir = (pedaco: string) => {
    const antes = texto.slice(0, cursor)
    escrever(`${antes}${pedaco}${texto.slice(cursor)}`, cursor + pedaco.length)
  }
  const aceitar = (s: Sugestao) => {
    const inicio = cursor - procurado.length - 1
    escrever(
      `${texto.slice(0, inicio)}${s.texto} ${texto.slice(cursor)}`,
      inicio + s.texto.length + 1
    )
    campo.current?.focus()
  }
  const enviar = () => {
    const pronto = texto.trim()
    if (pronto) {
      escrever('')
      enviarNoChat(id, tarefaId, pronto).catch((erro: unknown) => {
        // Nada do que o usuário escreveu se perde se o envio falhar.
        definirRascunho(id, pronto)
        mostrarErro(erro)
      })
    }
  }

  return (
    <div className="relative rounded-2xl border bg-fundo shadow-xs focus-within:border-foco">
      {abertas && (
        <ul
          role="listbox"
          aria-label={tipo === '@' ? t('arquivos') : t('chat')}
          className="absolute inset-x-0 bottom-full z-10 mb-1 rounded-xl border bg-flutuante p-1 shadow-lg"
        >
          {sugestoes.map((s, i) => (
            <li
              key={s.texto}
              role="option"
              aria-selected={i === marcada}
              onPointerDown={(e) => {
                e.preventDefault()
                aceitar(s)
              }}
              className={cx(
                'flex h-7 items-center gap-2 rounded-md px-2',
                i === marcada && 'bg-ativo'
              )}
            >
              <span className="shrink-0 truncate">{s.texto}</span>
              <span className="min-w-0 flex-1 truncate text-xs text-fraco">{s.detalhe}</span>
            </li>
          ))}
        </ul>
      )}
      <textarea
        ref={campo}
        rows={1}
        value={texto}
        aria-label={t('chat.escreva')}
        placeholder={t('chat.escreva')}
        onChange={(e) => escrever(e.target.value, e.target.selectionStart)}
        onSelect={(e) => setCursor(e.currentTarget.selectionStart)}
        onPaste={(e) => {
          // Imagem colada vira arquivo, e o Claude lê pelo caminho.
          if ([...e.clipboardData.items].some((i) => i.type.startsWith('image/'))) {
            e.preventDefault()
            pedir('area:ler').then((caminho) => inserir(`${caminho} `), mostrarErro)
          }
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          const solto = textoSolto(e.dataTransfer, caminhoDoArquivo)
          if (solto) {
            e.preventDefault()
            inserir(e.dataTransfer.types.includes(TIPO_ARQUIVO) ? `@${solto} ` : `${solto} `)
          }
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) {
            return
          }
          const passo = { ArrowDown: 1, ArrowUp: -1 }[e.key]
          if (abertas && passo) {
            e.preventDefault()
            setMarcada((marcada + passo + sugestoes.length) % sugestoes.length)
          } else if (abertas && (e.key === 'Enter' || e.key === 'Tab')) {
            e.preventDefault()
            aceitar(sugestoes[marcada]!)
          } else if (e.key === 'Escape') {
            if (abertas) {
              setSemSugestao(true)
            } else if (trabalhando) {
              pedir('chat:interromper', { id }).catch(mostrarErro)
            }
          } else if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            enviar()
          }
        }}
        className="block max-h-60 w-full resize-none bg-transparent px-4 pt-3 pb-1 leading-5 outline-none select-text placeholder:text-fraco focus-visible:outline-none"
      />
      <div className="flex items-center gap-1 px-2 pb-2">
        <select
          aria-label={t('chat.modo')}
          value={conversa.modo}
          onChange={(e) =>
            pedir('chat:modo', { id, modo: e.target.value as Conversa['modo'] }).catch(mostrarErro)
          }
          className="h-7 rounded-md bg-transparent px-1.5 text-xs text-fraco hover:bg-passar"
        >
          {modos.map((m) => (
            <option key={m} value={m}>
              {t(`chat.modo.${m}`)}
            </option>
          ))}
        </select>
        <select
          aria-label={t('chat.modelo')}
          value={['opus', 'sonnet', 'haiku'].find((m) => conversa.modelo.includes(m)) ?? ''}
          onChange={(e) =>
            pedir('chat:modelo', { id, modelo: e.target.value || 'default' }).catch(mostrarErro)
          }
          className="h-7 rounded-md bg-transparent px-1.5 text-xs text-fraco hover:bg-passar"
        >
          <option value="">{t('chat.modelo.padrao')}</option>
          <option value="opus">Opus</option>
          <option value="sonnet">Sonnet</option>
          <option value="haiku">Haiku</option>
        </select>
        <span className="flex-1" />
        {trabalhando && !texto.trim() ? (
          <BotaoIcone
            nome={`${t('chat.parar')} (Esc)`}
            className="rounded-full bg-botao text-no-botao hover:bg-botao hover:text-no-botao [&_svg]:size-3"
            onClick={() => void pedir('chat:interromper', { id }).catch(mostrarErro)}
          >
            <Square fill="currentColor" />
          </BotaoIcone>
        ) : (
          <BotaoIcone
            nome={t('chat.enviar')}
            disabled={!texto.trim()}
            className="rounded-full bg-botao text-no-botao hover:bg-botao hover:text-no-botao"
            onClick={enviar}
          >
            <ArrowUp />
          </BotaoIcone>
        )}
      </div>
    </div>
  )
}

/** Conversas longas começam mostrando o fim; o resto aparece se pedido. */
const DE_CADA_VEZ = 120

export function PainelChat({
  aba,
  tarefaId
}: {
  aba: Extract<Aba, { tipo: 'chat' }>
  tarefaId: string
}) {
  const { t } = useTranslation()
  const { id, sessao } = aba
  const conversa = useChats((e) => e.conversas[id])
  const [falha, setFalha] = useState(false)
  const [mostrar, setMostrar] = useState(DE_CADA_VEZ)
  const rolagem = useRef<HTMLDivElement>(null)
  const [noFim, setNoFim] = useState(true)
  const aberta = !!conversa
  useEffect(() => {
    if (!aberta) {
      abrirChat(id, tarefaId, sessao).catch((erro: unknown) => {
        mostrarErro(erro)
        setFalha(true)
      })
    }
  }, [aberta, id, tarefaId, sessao])
  useEffect(() => app().marcarNaoLido(id, false), [id])
  // Acompanha o texto só se o usuário já estava no fim; quem subiu para ler não é arrastado.
  useLayoutEffect(() => {
    if (noFim && rolagem.current) {
      rolagem.current.scrollTop = rolagem.current.scrollHeight
    }
  }, [conversa, noFim])

  if (!conversa) {
    return falha ? (
      <p className="m-auto text-fraco">{t('agente.nenhumInstalado')}</p>
    ) : (
      <LoaderCircle className="m-auto size-4 animate-spin text-fraco" />
    )
  }
  const visiveis = conversa.itens.slice(-mostrar)
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {conversa.sessao && (
        <BotaoIcone
          nome={t('chat.paraTerminal')}
          className="absolute top-2 right-3 z-10 bg-fundo"
          onClick={() => void trocarFormato(id, conversa.sessao!, 'terminal')}
        >
          <SquareTerminal />
        </BotaoIcone>
      )}
      <div
        ref={rolagem}
        onScroll={(e) => {
          const { scrollTop, scrollHeight, clientHeight } = e.currentTarget
          setNoFim(scrollHeight - scrollTop - clientHeight < 40)
        }}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        <div
          role="log"
          aria-label={t('chat')}
          className="mx-auto flex max-w-3xl flex-col gap-3 px-6 pt-11 pb-4 text-sm"
        >
          {visiveis.length < conversa.itens.length && (
            <Botao
              tom="discreto"
              className="self-center"
              onClick={() => setMostrar(mostrar + DE_CADA_VEZ)}
            >
              {t('chat.anteriores')}
            </Botao>
          )}
          {visiveis.map((item) => (
            <Linha key={item.id} item={item} />
          ))}
          {conversa.parcial && (
            <div className="markdown min-w-0 break-words select-text">
              <Texto texto={conversa.parcial} />
            </div>
          )}
          {conversa.estado === 'trabalhando' && !conversa.parcial && (
            <LoaderCircle className="size-4 animate-spin text-fraco" />
          )}
          {conversa.permissao && (
            <Permissao key={conversa.permissao.id} id={id} permissao={conversa.permissao} />
          )}
          {conversa.itens.length === 0 && conversa.estado === 'aberto' && (
            <p className="py-24 text-center text-lg text-fraco">{t('chat.vazio')}</p>
          )}
        </div>
      </div>
      <div className="mx-auto w-full max-w-3xl px-4 pb-4">
        {!noFim && (
          <BotaoIcone
            nome={t('chat.descer')}
            className="absolute bottom-32 left-1/2 -translate-x-1/2 rounded-full border bg-flutuante shadow-md"
            onClick={() => setNoFim(true)}
          >
            <ArrowDown />
          </BotaoIcone>
        )}
        <Compositor key={id} id={id} tarefaId={tarefaId} conversa={conversa} />
      </div>
    </div>
  )
}

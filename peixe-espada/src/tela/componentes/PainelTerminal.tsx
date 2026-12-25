import {
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  Eraser,
  Search,
  TextSelect,
  X
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { abaVisivel, grupoComFoco } from '../../comum/layout'
import { app, mostrarErro, useLayoutAtivo } from '../estado'
import { textoSolto, TIPO_ARQUIVO } from '../lib/arrastar'
import { atalhoDe, mostrarAtalho } from '../lib/comandos'
import { caminhoDoArquivo } from '../lib/sistema'
import { pegarTerminal } from '../lib/terminais'
import {
  BotaoIcone,
  classeCampo,
  cx,
  ItemDeContexto,
  MenuDeContexto,
  SeparadorDeContexto
} from './ui'

function Busca({ id, tarefaId, aoFechar }: { id: string; tarefaId: string; aoFechar: () => void }) {
  const { t } = useTranslation()
  const [texto, setTexto] = useState('')
  const terminal = pegarTerminal(id, tarefaId)
  const fechar = () => {
    terminal.fecharBusca()
    aoFechar()
  }
  return (
    <div
      role="search"
      className="absolute top-2 right-4 z-10 flex items-center gap-0.5 rounded-lg border bg-flutuante p-1 shadow-md"
    >
      <input
        autoFocus
        value={texto}
        aria-label={t('terminal.buscar')}
        placeholder={t('terminal.buscar')}
        onChange={(e) => {
          setTexto(e.target.value)
          terminal.buscar(e.target.value, 'proxima', true)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            terminal.buscar(texto, e.shiftKey ? 'anterior' : 'proxima')
          } else if (e.key === 'Escape') {
            fechar()
          }
        }}
        className={cx(classeCampo, 'h-7 w-52')}
      />
      <BotaoIcone nome={t('terminal.anterior')} onClick={() => terminal.buscar(texto, 'anterior')}>
        <ChevronUp />
      </BotaoIcone>
      <BotaoIcone nome={t('terminal.proxima')} onClick={() => terminal.buscar(texto, 'proxima')}>
        <ChevronDown />
      </BotaoIcone>
      <BotaoIcone nome={t('terminal.fecharBusca')} onClick={fechar}>
        <X />
      </BotaoIcone>
    </div>
  )
}

function ItensDoMenu({
  id,
  tarefaId,
  aoBuscar
}: {
  id: string
  tarefaId: string
  aoBuscar: () => void
}) {
  const { t } = useTranslation()
  const terminal = pegarTerminal(id, tarefaId)
  const mod = app().plataforma === 'darwin' ? '⌘' : 'Ctrl+'
  return (
    <>
      <ItemDeContexto
        atalho={`${mod}C`}
        disabled={!terminal.temSelecao()}
        onSelect={() => terminal.copiar()}
      >
        <Copy />
        {t('chat.copiar')}
      </ItemDeContexto>
      <ItemDeContexto atalho={`${mod}V`} onSelect={() => void terminal.colar().catch(mostrarErro)}>
        <ClipboardPaste />
        {t('terminal.colar')}
      </ItemDeContexto>
      <ItemDeContexto onSelect={() => terminal.selecionarTudo()}>
        <TextSelect />
        {t('terminal.tudo')}
      </ItemDeContexto>
      <SeparadorDeContexto />
      <ItemDeContexto
        atalho={mostrarAtalho(atalhoDe('buscar-no-terminal'))}
        // O menu devolve o foco ao terminal ao fechar; a busca abre depois disso.
        onSelect={() => setTimeout(aoBuscar, 60)}
      >
        <Search />
        {t('terminal.buscar')}
      </ItemDeContexto>
      <ItemDeContexto onSelect={() => terminal.limpar()}>
        <Eraser />
        {t('terminal.limpar')}
      </ItemDeContexto>
    </>
  )
}

export function PainelTerminal({ id, tarefaId }: { id: string; tarefaId: string }) {
  const lugar = useRef<HTMLDivElement>(null)
  const layout = useLayoutAtivo()
  const [buscando, setBuscando] = useState(false)
  const comFoco = !!layout && abaVisivel(grupoComFoco(layout))?.id === id
  useEffect(() => {
    const terminal = pegarTerminal(id, tarefaId)
    terminal.montar(lugar.current!)
    return () => terminal.desmontar()
  }, [id, tarefaId])
  useEffect(() => {
    const abrirBusca = (e: Event) => (e as CustomEvent<string>).detail === id && setBuscando(true)
    window.addEventListener('peixe-buscar', abrirBusca)
    return () => window.removeEventListener('peixe-buscar', abrirBusca)
  }, [id])
  useEffect(() => {
    if (comFoco) {
      pegarTerminal(id, tarefaId).focar()
      // Olhar conta como lido, inclusive ao voltar de outro programa para cá.
      const ler = () => app().marcarNaoLido(id, false)
      ler()
      window.addEventListener('focus', ler)
      return () => window.removeEventListener('focus', ler)
    }
    return undefined
  }, [comFoco, id, tarefaId])
  return (
    <>
      <MenuDeContexto
        itens={<ItensDoMenu id={id} tarefaId={tarefaId} aoBuscar={() => setBuscando(true)} />}
      >
        <div
          ref={lugar}
          data-terminal={id}
          data-foco={comFoco}
          onDragOver={(e) => {
            const { types } = e.dataTransfer
            if (types.includes(TIPO_ARQUIVO) || types.includes('Files')) {
              e.preventDefault()
            }
          }}
          onDrop={(e) => {
            const texto = textoSolto(e.dataTransfer, caminhoDoArquivo)
            if (texto) {
              e.preventDefault()
              pegarTerminal(id, tarefaId).escreverColado(`${texto} `)
            }
          }}
          className="min-h-0 flex-1 overflow-hidden"
        />
      </MenuDeContexto>
      {buscando && <Busca id={id} tarefaId={tarefaId} aoFechar={() => setBuscando(false)} />}
    </>
  )
}

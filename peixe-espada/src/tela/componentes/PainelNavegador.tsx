import {
  ArrowLeft,
  ArrowRight,
  Bug,
  ExternalLink,
  Monitor,
  RotateCw,
  Smartphone,
  SquareMousePointer,
  X
} from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Apontado } from '../../comum/contrato'
import { lerEndereco } from '../../comum/endereco'
import { todasAsAbas, trocarAba, type Aba } from '../../comum/layout'
import { app, mostrarErro, useApp } from '../estado'
import { pedir } from '../lib/sistema'
import { acompanhar, definirLugar, mudarPagina, pegarPagina, useNavegadores } from '../navegadores'
import { pedirAoAgente } from '../revisao'
import { Botao, BotaoIcone, classeCampo, cx } from './ui'

type AbaDeNavegador = Extract<Aba, { tipo: 'navegador' }>

/** Mudar uma página de lugar na árvore a recarregaria; todas moram aqui e só trocam de posição. */
export function CamadaDeNavegadores() {
  const layouts = useApp((e) => e.layouts)
  const abas = Object.entries(layouts).flatMap(([tarefaId, layout]) =>
    todasAsAbas(layout).flatMap((aba) => (aba.tipo === 'navegador' ? [{ tarefaId, aba }] : []))
  )
  return abas.map(({ tarefaId, aba }) => <Pagina key={aba.id} aba={aba} tarefaId={tarefaId} />)
}

function Pagina({ aba, tarefaId }: { aba: AbaDeNavegador; tarefaId: string }) {
  const lugar = useNavegadores((e) => e.lugares[aba.id])
  const elemento = useRef<HTMLElement>(null)
  // O endereço muda conforme se navega; repassá-lo faria a página recarregar.
  const [inicial] = useState(aba.endereco)
  // Páginas de tarefas que nunca foram abertas não gastam memória.
  const [viva, setViva] = useState(false)
  if (lugar && !viva) {
    setViva(true)
  }
  useEffect(
    () =>
      viva
        ? acompanhar(aba.id, tarefaId, elemento.current as unknown as Electron.WebviewTag)
        : undefined,
    [viva, aba.id, tarefaId]
  )
  return viva ? (
    <webview
      ref={elemento}
      src={inicial}
      partition="persist:navegador"
      style={lugar ?? { left: 0, top: 0, width: 800, height: 600 }}
      className={cx('pagina fixed z-[1] bg-white', !lugar && 'invisible')}
    />
  ) : null
}

const tamanhos = { livre: null, celular: 390 } as const

function PedidoApontado(p: { apontado: Apontado; tarefaId: string; aoFechar: () => void }) {
  const { t } = useTranslation()
  const [texto, setTexto] = useState('')
  const { apontado } = p
  const enviar = () => {
    const partes = [
      texto.trim(),
      t('navegador.pedido', { endereco: apontado.endereco, seletor: apontado.seletor }),
      apontado.componentes && t('navegador.componentes', { nomes: apontado.componentes }),
      apontado.html,
      apontado.imagem && t('navegador.imagem', { caminho: apontado.imagem })
    ]
    if (pedirAoAgente(p.tarefaId, partes.filter(Boolean).join('\n\n'))) {
      p.aoFechar()
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        enviar()
      }}
      className="flex items-center gap-2 border-b bg-link/6 px-3 py-2"
    >
      <span
        className="max-w-60 shrink-0 truncate font-mono text-xs text-fraco"
        title={apontado.html}
      >
        {apontado.componentes.split(' < ')[0] || apontado.seletor.split(' > ').at(-1)}
        {apontado.texto && ` “${apontado.texto.slice(0, 30)}”`}
      </span>
      <input
        autoFocus
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && p.aoFechar()}
        placeholder={t('revisao.dica')}
        aria-label={t('revisao.dica')}
        className={cx(classeCampo, 'h-7')}
      />
      <Botao type="submit" disabled={!texto.trim()}>
        {t('revisao.enviar')}
      </Botao>
      <BotaoIcone nome={t('cancelar')} onClick={p.aoFechar}>
        <X />
      </BotaoIcone>
    </form>
  )
}

export function PainelNavegador({ aba, tarefaId }: { aba: AbaDeNavegador; tarefaId: string }) {
  const { t } = useTranslation()
  const { id } = aba
  const pagina = useNavegadores((e) => e.paginas[id])
  const [digitado, setDigitado] = useState<string | null>(null)
  const [tamanho, setTamanho] = useState<keyof typeof tamanhos>('livre')
  const [apontando, setApontando] = useState(false)
  const [apontado, setApontado] = useState<Apontado | null>(null)
  const lugar = useRef<HTMLDivElement>(null)
  const vazia = aba.endereco === 'about:blank'

  useLayoutEffect(() => {
    const medir = () => definirLugar(id, lugar.current!.getBoundingClientRect())
    const observador = new ResizeObserver(medir)
    observador.observe(lugar.current!)
    // Dividir ou fechar um painel pode mudar a posição sem mudar o tamanho.
    observador.observe(document.querySelector('main')!)
    const parar = useApp.subscribe(() => requestAnimationFrame(() => lugar.current && medir()))
    window.addEventListener('resize', medir)
    medir()
    return () => {
      observador.disconnect()
      parar()
      window.removeEventListener('resize', medir)
      definirLugar(id, null)
    }
  }, [id])

  const ir = () => {
    if (digitado?.trim()) {
      const endereco = lerEndereco(digitado)
      app().mudarLayout((l) => trocarAba(l, id, (a) => ({ ...a, endereco }) as Aba))
      pegarPagina(id)
        ?.loadURL(endereco)
        .catch(() => {})
      setDigitado(null)
    }
  }
  const apontar = async () => {
    const alvo = pegarPagina(id)
    if (!alvo) {
      return
    }
    const webContentsId = alvo.getWebContentsId()
    if (apontando) {
      pedir('navegador:parar-de-apontar', { webContentsId }).catch(() => {})
      return
    }
    setApontando(true)
    alvo.focus()
    try {
      setApontado(await pedir('navegador:apontar', { webContentsId }))
    } catch {
      // Navegar no meio cancela a escolha.
    }
    setApontando(false)
  }

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          ir()
        }}
        className="flex h-9 shrink-0 items-center gap-0.5 border-b px-2"
      >
        <BotaoIcone
          nome={t('navegador.voltar')}
          disabled={!pagina?.podeVoltar}
          onClick={() => pegarPagina(id)?.goBack()}
        >
          <ArrowLeft />
        </BotaoIcone>
        <BotaoIcone
          nome={t('navegador.avancar')}
          disabled={!pagina?.podeAvancar}
          onClick={() => pegarPagina(id)?.goForward()}
        >
          <ArrowRight />
        </BotaoIcone>
        <BotaoIcone
          nome={t(pagina?.carregando ? 'chat.parar' : 'navegador.recarregar')}
          onClick={() => (pagina?.carregando ? pegarPagina(id)?.stop() : pegarPagina(id)?.reload())}
        >
          {pagina?.carregando ? <X /> : <RotateCw />}
        </BotaoIcone>
        <input
          autoFocus={vazia}
          value={digitado ?? (vazia ? '' : aba.endereco)}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setDigitado(e.target.value)}
          onBlur={() => setDigitado(null)}
          placeholder={t('navegador.endereco')}
          aria-label={t('navegador.endereco')}
          spellCheck={false}
          className={cx(classeCampo, 'mx-1 h-6 flex-1 text-xs')}
        />
        <BotaoIcone
          nome={t('navegador.apontar')}
          aria-pressed={apontando}
          className="aria-pressed:bg-link/20 aria-pressed:text-link"
          onClick={() => void apontar()}
        >
          <SquareMousePointer />
        </BotaoIcone>
        <BotaoIcone
          nome={t(tamanho === 'livre' ? 'navegador.celular' : 'navegador.livre')}
          onClick={() => setTamanho(tamanho === 'livre' ? 'celular' : 'livre')}
        >
          {tamanho === 'livre' ? <Smartphone /> : <Monitor />}
        </BotaoIcone>
        <BotaoIcone
          nome={t('navegador.ferramentas')}
          onClick={() => {
            const webContentsId = pegarPagina(id)?.getWebContentsId()
            if (webContentsId) {
              pedir('navegador:ferramentas', { webContentsId }).catch(mostrarErro)
            }
          }}
        >
          <Bug />
        </BotaoIcone>
        <BotaoIcone
          nome={t('navegador.fora')}
          disabled={vazia}
          onClick={() => void pedir('link:abrir', { endereco: aba.endereco }).catch(mostrarErro)}
        >
          <ExternalLink />
        </BotaoIcone>
      </form>
      {apontado && (
        <PedidoApontado
          apontado={apontado}
          tarefaId={tarefaId}
          aoFechar={() => setApontado(null)}
        />
      )}
      {pagina?.falha && (
        <div role="alert" className="flex items-center gap-3 border-b bg-perigo/8 px-3 py-2">
          <span className="flex-1">{t('navegador.falha', { motivo: pagina.falha })}</span>
          <Botao
            tom="discreto"
            onClick={() => {
              mudarPagina(id, { falha: '' })
              pegarPagina(id)
                ?.loadURL(aba.endereco)
                .catch(() => {})
            }}
          >
            {t('navegador.recarregar')}
          </Botao>
        </div>
      )}
      <div className="flex min-h-0 flex-1 justify-center bg-moldura">
        <div
          ref={lugar}
          data-navegador={id}
          className="min-h-0 w-full"
          style={{ maxWidth: tamanhos[tamanho] ?? undefined }}
        />
      </div>
    </>
  )
}

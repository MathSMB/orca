import { Check, ExternalLink, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { agentes } from '../../comum/agentes'
import type { Config } from '../../comum/contrato'
import { novoId } from '../../comum/layout'
import { app, mostrarErro, useApp } from '../estado'
import { atalhoDe, comandos, mostrarAtalho, teclaDoEvento } from '../lib/comandos'
import { pedir } from '../lib/sistema'
import { Botao, BotaoIcone, classeCampo, cx, Janela } from './ui'

interface Linha {
  secao: string
  nome: string
  detalhe?: string
  controle: ReactNode
}

function Seletor<T extends string>(p: {
  nome: string
  valor: T
  opcoes: { valor: T; nome: string }[]
  aoMudar: (valor: T) => void
}) {
  return (
    <select
      aria-label={p.nome}
      value={p.valor}
      onChange={(e) => p.aoMudar(e.target.value as T)}
      className={cx(classeCampo, 'w-48')}
    >
      {p.opcoes.map((o) => (
        <option key={o.valor} value={o.valor}>
          {o.nome}
        </option>
      ))}
    </select>
  )
}

/** Clica, aperta as teclas e pronto. Combinação já usada é recusada, dizendo por quem. */
function Atalho({ id, nome }: { id: string; nome: string }) {
  const { t } = useTranslation()
  const personalizados = useApp((e) => e.config.atalhos)
  const [gravando, setGravando] = useState(false)
  const [usado, setUsado] = useState('')
  const botao = useRef<HTMLButtonElement>(null)
  const atual = atalhoDe(id)
  const gravar = (atalho: string | null) => {
    const { [id]: _, ...outros } = app().config.atalhos
    void app()
      .mudarConfig({ atalhos: atalho ? { ...outros, [id]: atalho } : outros })
      .catch(mostrarErro)
    setGravando(false)
    setUsado('')
  }
  useEffect(() => {
    if (!gravando) {
      return undefined
    }
    const ouvir = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.key === 'Escape') {
        setGravando(false)
        setUsado('')
        return
      }
      if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) {
        return
      }
      const tecla = teclaDoEvento(e)
      // Uma tecla sozinha, ou só com Shift, impediria de digitar.
      if (!/^(Ctrl|Meta|Alt)\+/.test(tecla) && !/^(Shift\+)?F\d+$/.test(tecla)) {
        return
      }
      const outro = comandos.find((c) => c.id !== id && atalhoDe(c.id) === tecla)
      if (outro) {
        setUsado(t('config.atalho.usado', { nome: t(outro.nome) }))
      } else {
        gravar(tecla)
      }
    }
    window.addEventListener('keydown', ouvir, { capture: true })
    return () => window.removeEventListener('keydown', ouvir, { capture: true })
  })
  return (
    <div className="flex items-center gap-1">
      {usado && <span className="text-xs text-perigo">{usado}</span>}
      {personalizados[id] && (
        <BotaoIcone nome={t('config.atalho.restaurar')} onClick={() => gravar(null)}>
          <RotateCcw />
        </BotaoIcone>
      )}
      <button
        ref={botao}
        type="button"
        aria-label={`${nome}: ${mostrarAtalho(atual) || t('config.atalho.nenhum')}`}
        onClick={() => setGravando(true)}
        onBlur={() => setGravando(false)}
        className={cx(
          'h-7 min-w-28 rounded-md border px-2 font-mono text-xs',
          gravando && 'border-foco bg-ativo'
        )}
      >
        {gravando ? t('config.atalho.aperte') : mostrarAtalho(atual) || t('config.atalho.nenhum')}
      </button>
    </div>
  )
}

function AgentesProprios() {
  const { t } = useTranslation()
  const lista = useApp((e) => e.config.agentesProprios)
  const [nome, setNome] = useState('')
  const [comando, setComando] = useState('')
  const guardar = (agentesProprios: Config['agentesProprios']) =>
    app()
      .mudarConfig({ agentesProprios })
      .then(() => app().lerInstalados(), mostrarErro)
  return (
    <div className="flex w-72 flex-col gap-1.5">
      {lista.map((a) => (
        <div key={a.id} className="flex items-center gap-2">
          <span className="shrink-0">{a.nome}</span>
          <code className="min-w-0 flex-1 truncate font-mono text-xs text-fraco">{a.comando}</code>
          <BotaoIcone
            nome={t('config.agente.tirar', { nome: a.nome })}
            className="size-6"
            onClick={() => void guardar(lista.filter((x) => x.id !== a.id))}
          >
            <Trash2 />
          </BotaoIcone>
        </div>
      ))}
      <form
        className="flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault()
          void guardar([
            ...lista,
            { id: `proprio-${novoId()}`, nome: nome.trim(), comando: comando.trim() }
          ])
          setNome('')
          setComando('')
        }}
      >
        <input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          maxLength={40}
          placeholder={t('nome')}
          aria-label={t('config.agente.nome')}
          className={cx(classeCampo, 'w-24')}
        />
        <input
          value={comando}
          onChange={(e) => setComando(e.target.value)}
          maxLength={300}
          placeholder="aider --dark-mode"
          aria-label={t('config.agente.comando')}
          className={cx(classeCampo, 'font-mono text-xs')}
        />
        <Botao
          type="submit"
          tom="discreto"
          aria-label={t('config.agente.novo')}
          className="h-8 px-2"
          disabled={!nome.trim() || !comando.trim()}
        >
          <Plus />
        </Botao>
      </form>
    </div>
  )
}

const semAcento = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function Configuracoes() {
  const { t } = useTranslation()
  const config = useApp((e) => e.config)
  const instalados = useApp((e) => e.instalados)
  const versao = useApp((e) => e.versao)
  const [busca, setBusca] = useState('')
  const mudar = (mudanca: Partial<Config>) => void app().mudarConfig(mudanca).catch(mostrarErro)

  const linhas: Linha[] = [
    {
      secao: 'config.aparencia',
      nome: t('tema'),
      controle: (
        <Seletor
          nome={t('tema')}
          valor={config.tema}
          aoMudar={(tema) => mudar({ tema })}
          opcoes={(['sistema', 'claro', 'escuro'] as const).map((valor) => ({
            valor,
            nome: t(`tema.${valor}`)
          }))}
        />
      )
    },
    {
      secao: 'config.aparencia',
      nome: t('idioma'),
      controle: (
        <Seletor
          nome={t('idioma')}
          valor={config.idioma}
          aoMudar={(idioma) => mudar({ idioma })}
          opcoes={[
            { valor: 'sistema', nome: t('idioma.sistema') },
            { valor: 'pt-BR', nome: 'Português' },
            { valor: 'en', nome: 'English' }
          ]}
        />
      )
    },
    {
      secao: 'config.aparencia',
      nome: t('config.fonte'),
      detalhe: t('config.fonte.detalhe'),
      controle: (
        <input
          type="number"
          min={8}
          max={32}
          aria-label={t('config.fonte')}
          value={config.fonteTerminal}
          onChange={(e) => {
            const fonteTerminal = Math.round(Number(e.target.value))
            if (fonteTerminal >= 8 && fonteTerminal <= 32) {
              mudar({ fonteTerminal })
            }
          }}
          className={cx(classeCampo, 'w-20')}
        />
      )
    },
    {
      secao: 'config.agentes',
      nome: t('config.avisos'),
      detalhe: t('config.avisos.detalhe'),
      controle: (
        <input
          type="checkbox"
          aria-label={t('config.avisos')}
          checked={config.avisos}
          onChange={(e) => mudar({ avisos: e.target.checked })}
          className="size-4 accent-botao"
        />
      )
    },
    {
      secao: 'config.agentes',
      nome: t('config.preferido'),
      controle: (
        <Seletor
          nome={t('config.preferido')}
          valor={config.agentePreferido}
          aoMudar={(agentePreferido) => mudar({ agentePreferido })}
          opcoes={[...agentes, ...config.agentesProprios].map((a) => ({
            valor: a.id,
            nome: a.nome
          }))}
        />
      )
    },
    ...agentes.map((a) => ({
      secao: 'config.agentes',
      nome: a.nome,
      controle: instalados.includes(a.id) ? (
        <span className="flex items-center gap-1.5 text-fraco [&_svg]:size-3.5">
          <Check />
          {t('config.instalado')}
        </span>
      ) : (
        <Botao
          tom="discreto"
          onClick={() => void pedir('link:abrir', { endereco: a.site }).catch(mostrarErro)}
        >
          <ExternalLink />
          {t('config.comoInstalar')}
        </Botao>
      )
    })),
    {
      secao: 'config.agentes',
      nome: t('config.agente.novo'),
      detalhe: t('config.agente.detalhe'),
      controle: <AgentesProprios />
    },
    ...comandos.map((c) => ({
      secao: 'config.atalhos',
      nome: t(c.nome),
      controle: <Atalho id={c.id} nome={t(c.nome)} />
    })),
    {
      secao: 'config.sobre',
      nome: t('config.versao'),
      controle: <span className="text-fraco select-text">{versao}</span>
    },
    {
      secao: 'config.sobre',
      nome: t('config.registro'),
      detalhe: t('config.registro.detalhe'),
      controle: (
        <Botao tom="discreto" onClick={() => void pedir('registro:mostrar').catch(mostrarErro)}>
          {t('tarefa.mostrar')}
        </Botao>
      )
    },
    {
      secao: 'config.sobre',
      nome: t('config.encerrar'),
      detalhe: t('config.encerrar.detalhe'),
      controle: (
        <Botao tom="perigo" onClick={() => void pedir('terminais:encerrar').catch(mostrarErro)}>
          {t('fechar.encerrar')}
        </Botao>
      )
    }
  ]
  const procurado = semAcento(busca.trim())
  const achadas = linhas.filter((l) =>
    semAcento(`${l.nome} ${l.detalhe ?? ''} ${t(l.secao)}`).includes(procurado)
  )
  return (
    <Janela
      titulo={t('config')}
      aoFechar={() => app().abrirDialogo(null)}
      className="top-[8%] h-[80vh] max-h-[80vh] w-[720px]"
    >
      <input
        type="search"
        autoFocus
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        placeholder={t('config.buscar')}
        aria-label={t('config.buscar')}
        className={cx(classeCampo, 'shrink-0')}
      />
      <div className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2">
        {[...Map.groupBy(achadas, (l) => l.secao)].map(([secao, dela]) => (
          <section key={secao} aria-label={t(secao)} className="mb-5">
            <h2 className="mb-1 text-xs font-semibold text-fraco">{t(secao)}</h2>
            {dela.map((l) => (
              <div key={l.nome} className="flex min-h-11 items-center gap-4 border-b py-1.5">
                <div className="min-w-0 flex-1">
                  {l.nome}
                  {l.detalhe && <p className="text-xs text-fraco">{l.detalhe}</p>}
                </div>
                {l.controle}
              </div>
            ))}
          </section>
        ))}
        {achadas.length === 0 && <p className="py-10 text-center text-fraco">{t('paleta.nada')}</p>}
      </div>
    </Janela>
  )
}

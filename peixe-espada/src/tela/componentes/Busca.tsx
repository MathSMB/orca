import { useVirtualizer } from '@tanstack/react-virtual'
import { CaseSensitive, Regex, WholeWord } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ErroDoApp, type Achado } from '../../comum/contrato'
import { app } from '../estado'
import { pedir } from '../lib/sistema'
import { classeCampo, cx, Dica } from './ui'

function Destacado({ achado }: { achado: Achado }) {
  const partes: React.ReactNode[] = []
  let fim = 0
  for (const [a, b] of achado.trechos) {
    if (a < achado.texto.length) {
      partes.push(
        achado.texto.slice(fim, a),
        <mark key={a} className="rounded-xs bg-espera/35 text-inherit">
          {achado.texto.slice(a, b)}
        </mark>
      )
      fim = b
    }
  }
  return (
    <span className="truncate font-mono text-xs whitespace-pre">
      {partes}
      {achado.texto.slice(fim)}
    </span>
  )
}

export function PainelDeBusca({ tarefaId }: { tarefaId: string }) {
  const { t } = useTranslation()
  const [texto, setTexto] = useState('')
  const [em, setEm] = useState('')
  const [opcoes, setOpcoes] = useState({ maiusculas: false, palavra: false, regex: false })
  const [resultado, setResultado] = useState<{ achados: Achado[]; mais: boolean }>()
  const [falha, setFalha] = useState('')
  const rolagem = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let vivo = true
    // Esperar uma pausa na digitação evita uma busca por letra.
    const espera = setTimeout(async () => {
      if (!texto) {
        setResultado(undefined)
        setFalha('')
        return
      }
      try {
        const busca = { texto, ...opcoes, ...(em ? { em } : {}) }
        const novo = await pedir('busca:texto', { tarefaId, busca })
        if (vivo) {
          setResultado(novo)
          setFalha('')
        }
      } catch (erro) {
        if (vivo && erro instanceof ErroDoApp && erro.codigo !== 'cancelado') {
          setFalha(erro.detalhe)
        }
      }
    }, 180)
    return () => {
      vivo = false
      clearTimeout(espera)
    }
  }, [texto, em, opcoes, tarefaId])

  const linhas = useMemo(() => {
    const porArquivo = Map.groupBy(resultado?.achados ?? [], (a) => a.caminho)
    return [...porArquivo].flatMap(([caminho, achados]) => [
      { caminho, quantos: achados.length },
      ...achados
    ])
  }, [resultado])
  const virtual = useVirtualizer({
    count: linhas.length,
    getScrollElement: () => rolagem.current,
    estimateSize: () => 24,
    overscan: 12
  })
  const arquivos = linhas.length - (resultado?.achados.length ?? 0)

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-1.5 px-2 pt-1 pb-2">
        <div className="relative">
          <input
            autoFocus
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder={t('busca')}
            aria-label={t('busca')}
            className={cx(classeCampo, 'pr-22')}
          />
          <div className="absolute inset-y-0 right-1 flex items-center">
            {(
              [
                ['maiusculas', CaseSensitive],
                ['palavra', WholeWord],
                ['regex', Regex]
              ] as const
            ).map(([qual, Icone]) => (
              <Dica key={qual} texto={t(`busca.${qual}`)}>
                <button
                  type="button"
                  aria-label={t(`busca.${qual}`)}
                  aria-pressed={opcoes[qual]}
                  onClick={() => setOpcoes({ ...opcoes, [qual]: !opcoes[qual] })}
                  className={cx(
                    'grid size-6 place-items-center rounded text-fraco hover:bg-passar [&_svg]:size-4',
                    opcoes[qual] && 'bg-ativo text-texto'
                  )}
                >
                  <Icone />
                </button>
              </Dica>
            ))}
          </div>
        </div>
        <input
          value={em}
          onChange={(e) => setEm(e.target.value)}
          placeholder={t('busca.em')}
          aria-label={t('busca.em')}
          className={cx(classeCampo, 'h-7')}
        />
        <p className="min-h-4 truncate px-1 text-xs text-fraco" aria-live="polite">
          {falha
            ? falha
            : resultado &&
              t(resultado.mais ? 'busca.muitos' : 'busca.total', {
                count: resultado.achados.length,
                arquivos
              })}
        </p>
      </div>
      <div ref={rolagem} className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        <div className="relative" style={{ height: virtual.getTotalSize() }}>
          {virtual.getVirtualItems().map(({ index, start, key }) => {
            const linha = linhas[index]!
            const achado = 'linha' in linha ? linha : null
            return (
              <button
                key={key}
                type="button"
                onClick={() =>
                  app().abrirArquivo(linha.caminho, {
                    previa: true,
                    ...(achado ? { linha: achado.linha, coluna: achado.coluna } : {})
                  })
                }
                style={{ transform: `translateY(${start}px)` }}
                className={cx(
                  'absolute inset-x-0 top-0 flex h-6 items-center gap-2 rounded-md px-2 text-left hover:bg-passar',
                  achado && 'pl-5'
                )}
              >
                {achado ? (
                  <Destacado achado={achado} />
                ) : (
                  <>
                    <span className="shrink-0 font-medium">{linha.caminho.split('/').at(-1)}</span>
                    <span className="min-w-0 flex-1 truncate text-xs text-fraco">
                      {linha.caminho.split('/').slice(0, -1).join('/')}
                    </span>
                    <span className="text-xs text-fraco">
                      {'quantos' in linha && linha.quantos}
                    </span>
                  </>
                )}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

import { PanelLeft, PanelRight } from 'lucide-react'
import { Tooltip } from 'radix-ui'
import { useTranslation } from 'react-i18next'
import { Toaster } from 'sonner'
import { Area } from './componentes/Area'
import { BarraDeStatus } from './componentes/BarraDeStatus'
import { BarraLateral } from './componentes/BarraLateral'
import { BoasVindas } from './componentes/BoasVindas'
import { Dialogos } from './componentes/Dialogos'
import { CamadaDeNavegadores } from './componentes/PainelNavegador'
import { Marca } from './componentes/Marca'
import { BarraDireita } from './componentes/BarraDireita'
import { Alca, BotaoIcone, cx } from './componentes/ui'
import { app, useApp } from './estado'

function Topo() {
  const { t } = useTranslation()
  const tarefa = useApp((e) => e.tarefas.find((x) => x.id === e.ativa))
  const projeto = useApp((e) => e.projetos.find((p) => p.id === tarefa?.projetoId))
  const { mudarConfig } = app()
  return (
    <header className="topo flex h-9 shrink-0 items-center gap-2 text-fraco">
      <Marca className="ml-3 w-6 shrink-0 text-texto" />
      <BotaoIcone
        nome={t('barra.esquerda')}
        onClick={() => void mudarConfig({ esquerdaAberta: !app().config.esquerdaAberta })}
      >
        <PanelLeft />
      </BotaoIcone>
      <span className="min-w-0 flex-1 truncate">
        {tarefa && projeto
          ? tarefa.principal
            ? projeto.nome
            : `${projeto.nome} / ${tarefa.nome}`
          : 'Peixe-espada'}
      </span>
      {projeto && (
        <BotaoIcone
          nome={t('barra.direita')}
          onClick={() => void app().mudarConfig({ direitaAberta: !app().config.direitaAberta })}
        >
          <PanelRight />
        </BotaoIcone>
      )}
    </header>
  )
}

export function App() {
  const temProjeto = useApp((e) => e.projetos.length > 0)
  const direita = useApp((e) => e.config.direitaAberta) && temProjeto
  const esquerda = useApp((e) => e.config.esquerdaAberta) && temProjeto
  const { mudarConfig } = app()
  return (
    <Tooltip.Provider delayDuration={500}>
      <div className="flex h-full flex-col">
        <Topo />
        <div className="flex min-h-0 flex-1">
          {esquerda && (
            <>
              <BarraLateral />
              <Alca
                direcao="lado"
                aoArrastar={(e) =>
                  useApp.setState((s) => ({
                    config: {
                      ...s.config,
                      esquerdaLargura: Math.round(Math.min(480, Math.max(180, e.clientX)))
                    }
                  }))
                }
                aoSoltar={() => void mudarConfig({ esquerdaLargura: app().config.esquerdaLargura })}
              />
            </>
          )}
          <main
            className={cx(
              'flex min-w-0 flex-1 overflow-hidden rounded-xl border bg-fundo',
              !esquerda && 'ml-2',
              !direita && 'mr-2'
            )}
          >
            {temProjeto ? <Area /> : <BoasVindas />}
          </main>
          {temProjeto && <BarraDireita />}
        </div>
        <BarraDeStatus />
      </div>
      <CamadaDeNavegadores />
      <Dialogos />
      <Toaster theme="system" position="bottom-right" />
    </Tooltip.Provider>
  )
}

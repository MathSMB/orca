import { Files, GitBranch, GitPullRequest, Search } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { app, useApp } from '../estado'
import { atalhoDe, mostrarAtalho } from '../lib/comandos'
import { PainelDeBusca } from './Busca'
import { PainelGitHub } from './PainelGitHub'
import { PainelGit } from './PainelGit'
import { Explorador } from './Explorador'
import { Alca, BotaoIcone } from './ui'

const paineis = [
  { aba: 'arquivos', nome: 'arquivos', Icone: Files, Painel: Explorador },
  { aba: 'busca', nome: 'busca', Icone: Search, Painel: PainelDeBusca },
  { aba: 'git', nome: 'git', Icone: GitBranch, Painel: PainelGit },
  { aba: 'github', nome: 'github', Icone: GitPullRequest, Painel: PainelGitHub }
] as const

export function BarraDireita() {
  const { t } = useTranslation()
  const { direitaAberta, direitaAba, direitaLargura } = useApp((e) => e.config)
  const tarefa = useApp((e) => e.tarefas.find((x) => x.id === e.ativa))
  if (!direitaAberta || !tarefa) {
    return null
  }
  const { Painel } = paineis.find((p) => p.aba === direitaAba) ?? paineis[0]
  return (
    <>
      <Alca
        direcao="lado"
        aoArrastar={(e) =>
          useApp.setState((s) => ({
            config: {
              ...s.config,
              direitaLargura: Math.round(
                Math.min(640, Math.max(220, window.innerWidth - e.clientX))
              )
            }
          }))
        }
        aoSoltar={() => void app().mudarConfig({ direitaLargura: app().config.direitaLargura })}
      />
      <aside
        aria-label={t('barra.direita')}
        style={{ width: direitaLargura }}
        className="flex min-h-0 shrink-0 flex-col"
      >
        <div role="tablist" className="flex h-[38px] shrink-0 items-center gap-0.5 px-2">
          {paineis.map(({ aba, nome, Icone }) => (
            <BotaoIcone
              key={aba}
              role="tab"
              aria-selected={aba === direitaAba}
              nome={`${t(nome)} (${mostrarAtalho(atalhoDe(aba))})`}
              className="aria-selected:bg-ativo aria-selected:text-texto"
              onClick={() => void app().mudarConfig({ direitaAba: aba })}
            >
              <Icone />
            </BotaoIcone>
          ))}
        </div>
        {tarefa.existe && <Painel key={tarefa.id} tarefaId={tarefa.id} />}
      </aside>
    </>
  )
}

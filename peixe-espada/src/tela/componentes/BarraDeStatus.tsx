import { GitBranch, Languages, SunMoon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useChats } from '../chats'
import { useApp } from '../estado'
import { Recursos } from './Recursos'
import { cx, Dica, Escolha, Menu } from './ui'

const classe = 'flex h-5 items-center gap-1.5 rounded px-1.5 hover:bg-passar [&_svg]:size-3.5'

export function BarraDeStatus() {
  const { t } = useTranslation()
  const tarefa = useApp((e) => e.tarefas.find((x) => x.id === e.ativa))
  const git = useApp((e) => e.git[e.ativa ?? '']?.estado)
  const ramo = git?.ramo ?? tarefa?.ramo
  const uso = useChats((e) => e.uso)
  const quantos = useApp((e) => Object.keys(e.situacoes).length)
  const config = useApp((e) => e.config)
  const mudar = useApp((e) => e.mudarConfig)
  return (
    <footer className="flex h-7 shrink-0 items-center gap-1 px-2 text-xs text-fraco">
      {ramo && (
        <span className="flex items-center gap-1.5 px-1.5 [&_svg]:size-3.5">
          <GitBranch />
          {ramo}
          {!!git?.atras && <span>↓{git.atras}</span>}
          {!!git?.aFrente && <span>↑{git.aFrente}</span>}
        </span>
      )}
      <span className="flex-1" />
      {uso?.sessao != null && (
        <Dica
          texto={t('chat.uso', {
            sessao: Math.round(uso.sessao * 100),
            semana: Math.round((uso.semana ?? 0) * 100)
          })}
        >
          <span className={cx('px-1.5 tabular-nums', uso.sessao > 0.85 && 'text-espera')}>
            {t('chat.usoCurto', { sessao: Math.round(uso.sessao * 100) })}
          </span>
        </Dica>
      )}
      <Recursos quantos={quantos} />
      <Menu
        gatilho={
          <button type="button" className={classe}>
            <Languages />
            {t('idioma')}
          </button>
        }
      >
        <Escolha
          titulo={t('idioma')}
          valor={config.idioma}
          aoEscolher={(idioma) => void mudar({ idioma })}
          opcoes={[
            { valor: 'sistema', nome: t('idioma.sistema') },
            { valor: 'pt-BR', nome: 'Português' },
            { valor: 'en', nome: 'English' }
          ]}
        />
      </Menu>
      <Menu
        gatilho={
          <button type="button" className={classe}>
            <SunMoon />
            {t('tema')}
          </button>
        }
      >
        <Escolha
          titulo={t('tema')}
          valor={config.tema}
          aoEscolher={(tema) => void mudar({ tema })}
          opcoes={(['sistema', 'claro', 'escuro'] as const).map((valor) => ({
            valor,
            nome: t(`tema.${valor}`)
          }))}
        />
      </Menu>
    </footer>
  )
}

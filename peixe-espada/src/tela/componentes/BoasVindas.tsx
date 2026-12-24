import { FolderPlus, GitFork } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { app } from '../estado'
import { abrirPasta } from './BarraLateral'
import { Marca } from './Marca'
import { Botao } from './ui'

export function BoasVindas() {
  const { t } = useTranslation()
  return (
    <div className="m-auto flex max-w-sm flex-col items-center gap-3 p-6 text-center">
      <Marca className="mb-2 w-24" />
      <h1 className="text-lg font-semibold">{t('vazio.titulo')}</h1>
      <p className="text-fraco">{t('vazio.texto')}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <Botao onClick={() => void abrirPasta()}>
          <FolderPlus />
          {t('projeto.abrirPasta')}
        </Botao>
        <Botao tom="discreto" onClick={() => app().abrirDialogo({ tipo: 'clonar' })}>
          <GitFork />
          {t('projeto.clonar')}
        </Botao>
      </div>
    </div>
  )
}

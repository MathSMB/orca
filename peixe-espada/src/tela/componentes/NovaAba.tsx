import {
  Download,
  Globe,
  History,
  MessageSquare,
  Plus,
  Sparkles,
  SquareTerminal
} from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Conversa } from '../../comum/contrato'
import { app, mostrarErro, nomeDoAgente, useApp } from '../estado'
import { atalhoDe, mostrarAtalho } from '../lib/comandos'
import { pedir } from '../lib/sistema'
import { classeItem, classeMenu, Item, Menu, Separador } from './ui'

function Conversas({ grupoId }: { grupoId: string }) {
  const { t, i18n } = useTranslation()
  const [conversas, setConversas] = useState<Conversa[]>()
  const quando = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'short', timeStyle: 'short' })
  const buscar = (aberto: boolean) => {
    const { ativa } = app()
    if (aberto && ativa) {
      pedir('agente:conversas', { tarefaId: ativa }).then(setConversas, mostrarErro)
    }
  }
  return (
    <DropdownMenu.Sub onOpenChange={buscar}>
      <DropdownMenu.SubTrigger className={classeItem}>
        <History />
        {t('agente.continuar')}
      </DropdownMenu.SubTrigger>
      <DropdownMenu.Portal>
        <DropdownMenu.SubContent className={`${classeMenu} max-w-96`} collisionPadding={8}>
          {conversas?.map((c) => (
            <Item
              key={c.id}
              atalho={quando.format(c.quando)}
              onSelect={() => app().abrirTerminal({ grupoId, agente: 'claude', sessao: c.id })}
            >
              <span className="truncate">{c.titulo}</span>
            </Item>
          ))}
          {conversas?.length === 0 && <Item disabled>{t('agente.nenhuma')}</Item>}
        </DropdownMenu.SubContent>
      </DropdownMenu.Portal>
    </DropdownMenu.Sub>
  )
}

/** Os comandos oficiais, de https://code.claude.com/docs/en/setup */
const comandoDeInstalar = (): string =>
  app().plataforma === 'win32'
    ? 'irm https://claude.ai/install.ps1 | iex'
    : 'curl -fsSL https://claude.ai/install.sh | bash'

export function MenuDeNovaAba({ grupoId }: { grupoId: string }) {
  const { t } = useTranslation()
  const instalados = useApp((e) => e.instalados)
  return (
    <Menu
      // Um agente instalado há pouco aparece sem reiniciar o app.
      aoAbrir={() =>
        void app()
          .lerInstalados()
          .catch(() => {})
      }
      gatilho={
        <button
          type="button"
          aria-label={t('aba.nova')}
          title={t('aba.nova')}
          className="grid size-7 shrink-0 place-items-center rounded-md text-fraco hover:bg-passar hover:text-texto [&_svg]:size-4"
        >
          <Plus />
        </button>
      }
    >
      <Item
        atalho={mostrarAtalho(atalhoDe('novo-terminal'))}
        onSelect={() => app().abrirTerminal({ grupoId })}
      >
        <SquareTerminal />
        {t('aba.novoTerminal')}
      </Item>
      {instalados.includes('claude') && (
        <Item
          atalho={mostrarAtalho(atalhoDe('novo-chat'))}
          onSelect={() => app().abrirChat({ grupoId })}
        >
          <MessageSquare />
          {t('chat.novo')}
        </Item>
      )}
      <Item onSelect={() => app().abrirNavegador(undefined, grupoId)}>
        <Globe />
        {t('navegador')}
      </Item>
      <Separador />
      {instalados.map((id) => (
        <Item key={id} onSelect={() => app().abrirTerminal({ grupoId, agente: id })}>
          <Sparkles />
          {nomeDoAgente(id)}
        </Item>
      ))}
      {instalados.includes('claude') ? (
        <Conversas grupoId={grupoId} />
      ) : (
        <Item onSelect={() => app().abrirTerminal({ grupoId, sugerido: comandoDeInstalar() })}>
          <Download />
          {t('agente.instalar')}
        </Item>
      )}
    </Menu>
  )
}

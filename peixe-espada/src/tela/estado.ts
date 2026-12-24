import { toast } from 'sonner'
import { create } from 'zustand'
import type { Config, Inicio } from '../comum/contrato'
import { pedir } from './lib/sistema'
import { mudarIdioma } from './lib/textos'

interface EstadoDoApp extends Inicio {
  shell: string
  definirShell(shell: string): void
  mudarConfig(mudanca: Partial<Config>): Promise<void>
  avisarErro(texto: string): void
}

export const useApp = create<EstadoDoApp>()((set) => ({
  config: { idioma: 'sistema', tema: 'sistema', fonteTerminal: 13 },
  idioma: 'pt-BR',
  plataforma: 'linux',
  windows: 0,
  versao: '',
  shell: '',
  definirShell: (shell) => set({ shell }),
  async mudarConfig(mudanca) {
    const { config, idioma } = await pedir('config:gravar', mudanca)
    mudarIdioma(idioma)
    set({ config, idioma })
  },
  avisarErro: (texto) => void toast.error(texto)
}))

export async function iniciarEstado(): Promise<void> {
  const inicio = await pedir('app:inicio')
  mudarIdioma(inicio.idioma)
  useApp.setState(inicio)
}

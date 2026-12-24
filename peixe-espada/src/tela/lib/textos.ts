import { criarTextos, type Idioma } from '../../comum/textos'

/** Usada também fora do React, como no terminal. */
export const textos = criarTextos('pt-BR')

export const t = (chave: string, valores?: Record<string, unknown>): string =>
  textos.t(chave, valores ?? {})

export function mudarIdioma(idioma: Idioma): void {
  void textos.changeLanguage(idioma)
  document.documentElement.lang = idioma
}

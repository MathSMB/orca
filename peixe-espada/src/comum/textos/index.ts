import { createInstance, type i18n } from 'i18next'
import en from './en.json'
import ptBR from './pt-BR.json'
import type { Config } from '../contrato'

export type Idioma = 'pt-BR' | 'en'

export function escolherIdioma(preferencia: Config['idioma'], doSistema: string): Idioma {
  if (preferencia !== 'sistema') {
    return preferencia
  }
  return doSistema.toLowerCase().startsWith('pt') ? 'pt-BR' : 'en'
}

export function criarTextos(idioma: Idioma): i18n {
  const textos = createInstance()
  void textos.init({
    lng: idioma,
    fallbackLng: 'pt-BR',
    initAsync: false,
    keySeparator: false,
    nsSeparator: false,
    interpolation: { escapeValue: false },
    resources: { 'pt-BR': { translation: ptBR }, en: { translation: en } }
  })
  return textos
}

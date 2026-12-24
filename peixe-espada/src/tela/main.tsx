import { createRoot } from 'react-dom/client'
import { I18nextProvider } from 'react-i18next'
import { App } from './App'
import { iniciarEstado } from './estado'
import './estilo.css'
import { ligarAgentes } from './lib/agentes'
import { ligarAtalhos } from './lib/comandos'
import { ligarTerminais } from './lib/terminais'
import { textos } from './lib/textos'

// O terminal mede a letra ao abrir; com a fonte ainda chegando, mediria a letra errada.
await Promise.all([iniciarEstado(), document.fonts.load("13px 'Geist Mono'")])
ligarTerminais()
ligarAgentes()
ligarAtalhos()
createRoot(document.getElementById('raiz')!).render(
  <I18nextProvider i18n={textos}>
    <App />
  </I18nextProvider>
)

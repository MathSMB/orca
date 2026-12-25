import { createRoot } from 'react-dom/client'
import { I18nextProvider } from 'react-i18next'
import { App } from './App'
import { lerPasta } from './arvore'
import { ligarChats } from './chats'
import { iniciarEstado } from './estado'
import './estilo.css'
import { ligarAgentes } from './lib/agentes'
import { ligarAtalhos } from './lib/comandos'
import { ligarTerminais } from './lib/terminais'
import { conferirPasta } from './lib/documentos'
import { ligarGit, relerGit } from './lib/git'
import { ouvir } from './lib/sistema'
import { ligarNavegadores } from './navegadores'
import { textos } from './lib/textos'

// O terminal mede a letra ao abrir; com a fonte ainda chegando, mediria a letra errada.
await Promise.all([iniciarEstado(), document.fonts.load("13px 'Geist Mono'")])
ligarTerminais()
ligarAgentes()
ligarGit()
ligarChats()
ligarNavegadores()
ligarAtalhos()
ouvir('arquivo:mudou', ({ tarefaId, pasta }) => {
  void lerPasta(tarefaId, pasta)
  conferirPasta(tarefaId, pasta)
  relerGit(tarefaId)
})
createRoot(document.getElementById('raiz')!).render(
  <I18nextProvider i18n={textos}>
    <App />
  </I18nextProvider>
)

import { app, BrowserWindow } from 'electron'
import { criarJanela } from './janela'

app.whenReady().then(() => {
  criarJanela()
  // No Mac, o app continua aberto sem janelas; clicar no ícone abre outra.
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) criarJanela()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

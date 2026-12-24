import { contextBridge, ipcRenderer, webUtils, type IpcRendererEvent } from 'electron'
import type { Ponte } from '../comum/contrato'

// A ponte só carrega mensagens. Quem confere cada uma é o sistema.
const ponte: Ponte = {
  chamar: (pedido, dados) => ipcRenderer.invoke('pedido', pedido, dados),
  ouvir: (aviso, fazer) => {
    const aoReceber = (_evento: IpcRendererEvent, nome: string, dados: unknown) => {
      if (nome === aviso) {
        fazer(dados as never)
      }
    }
    ipcRenderer.on('aviso', aoReceber)
    return () => ipcRenderer.off('aviso', aoReceber)
  },
  caminhoDoArquivo: (arquivo) => webUtils.getPathForFile(arquivo)
}

contextBridge.exposeInMainWorld('ponte', ponte)

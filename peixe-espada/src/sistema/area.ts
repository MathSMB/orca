import { app, clipboard } from 'electron'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

/** Texto da área de transferência. Imagem vira arquivo, e o caminho dela é que é colado. */
export async function lerArea(): Promise<string> {
  const texto = await clipboard.readText()
  if (texto || !(await clipboard.has('image/png'))) {
    return texto
  }
  const [item] = await clipboard.read()
  const imagem = await item?.getType('image/png')
  if (!(imagem instanceof Blob)) {
    return ''
  }
  const pasta = join(app.getPath('temp'), 'peixe-espada')
  await mkdir(pasta, { recursive: true, mode: 0o700 })
  const arquivo = join(pasta, `colado-${Date.now()}.png`)
  await writeFile(arquivo, Buffer.from(await imagem.arrayBuffer()), { mode: 0o600 })
  return /\s/.test(arquivo) ? `"${arquivo}"` : arquivo
}

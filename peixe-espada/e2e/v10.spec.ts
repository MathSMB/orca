import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test } from '@playwright/test'
import { esperarNoTerminal, fotografar, rodar } from './abrir'
import { claudeDeMentira } from './claude'
import { abrirComProjeto } from './projeto'

const pagina = `<!doctype html><title>Minha loja</title><body style="font:16px sans-serif;margin:40px">
<h1>Loja</h1><button id="comprar" style="padding:12px 20px" onclick="document.title='cliquei'">Comprar</button>
<script>document.body.dataset.tem = String('require' in window || 'ponte' in window || 'process' in window)</script>`

test('V10: servidor do terminal abre no app, e apontar um elemento vira pedido', async () => {
  const servidor = createServer((_p, r) => r.setHeader('content-type', 'text/html').end(pagina))
  await new Promise<void>((pronto) => servidor.listen(0, '127.0.0.1', pronto))
  const { port } = servidor.address() as AddressInfo
  const { app, tela } = await abrirComProjeto(undefined, claudeDeMentira())

  await rodar(tela, `echo http://localhost:${port}/`)
  await tela.getByRole('button', { name: 'Abrir', exact: true }).click()
  const webview = tela.locator('webview')
  await expect(webview).toBeVisible()
  const naPagina = (codigo: string) =>
    webview.evaluate(
      (w, c) =>
        (w as unknown as { executeJavaScript(c: string): Promise<unknown> }).executeJavaScript(c),
      codigo
    )
  await expect.poll(() => naPagina('document.title')).toBe('Minha loja')
  expect(await naPagina('document.body.dataset.tem')).toBe('false')

  // Dividir a tela não recarrega a página.
  await naPagina('window.marca = 1')
  await tela.getByRole('button', { name: /Dividir para baixo/ }).click()
  await expect(tela.locator('[data-grupo]')).toHaveCount(2)
  expect(await naPagina('window.marca')).toBe(1)
  await tela.waitForTimeout(400)

  await tela.getByRole('button', { name: 'Apontar um elemento e pedir ao agente' }).click()
  const caixa = (await tela.locator('[data-navegador]').boundingBox())!
  const alvo = (await naPagina(
    '(({x,y})=>({x,y}))(document.getElementById("comprar").getBoundingClientRect())'
  )) as { x: number; y: number }
  await tela.waitForTimeout(300)
  await tela.mouse.move(caixa.x + alvo.x + 20, caixa.y + alvo.y + 15, { steps: 4 })
  await tela.waitForTimeout(200)
  await fotografar(tela, 'v10-apontar')
  await tela.mouse.click(caixa.x + alvo.x + 20, caixa.y + alvo.y + 15)
  await tela.getByLabel('O que precisa mudar aqui?').fill('deixe verde')
  // O clique escolheu o botão sem acioná-lo.
  expect(await naPagina('document.title')).toBe('Minha loja')
  await tela.getByRole('button', { name: 'Enviar ao agente' }).click()
  await esperarNoTerminal(tela, 'deixe verde')
  await esperarNoTerminal(tela, '#comprar')
  await esperarNoTerminal(tela, /apontado-\d+\.png/)
  await app.close()
  servidor.close()
})

import { expect, test } from '@playwright/test'
import { esperarNoTerminal, rodar } from './abrir'
import { abrirComProjeto } from './projeto'

// O que costuma quebrar só depois de empacotar: terminal, busca e editor.
test('o app empacotado roda terminal, busca e editor', async () => {
  test.skip(!process.env.PEIXE_EMPACOTADO, 'Só na CI, depois de gerar o pacote.')
  const { app, tela } = await abrirComProjeto()
  await rodar(tela, 'echo funciona')
  await esperarNoTerminal(tela, /^funciona$/m)
  await tela.keyboard.press('ControlOrMeta+Shift+f')
  await tela.getByLabel('Buscar no projeto', { exact: true }).fill('className')
  await tela.getByRole('button', { name: /className/ }).click()
  await expect(tela.locator('.monaco-editor .view-lines')).toContainText('className')
  await app.close()
})

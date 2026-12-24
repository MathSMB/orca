import { expect, test } from '@playwright/test'
import { abrir, fotografar } from './abrir'

test('abre uma janela, e a tela não alcança o Node', async () => {
  const { app, tela } = await abrir()
  await expect(tela).toHaveTitle('Peixe-espada')
  await fotografar(tela, '1-janela')
  expect(await tela.evaluate(() => 'require' in window || 'process' in window)).toBe(false)
  await app.close()
})

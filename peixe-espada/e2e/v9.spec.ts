import { expect, test } from '@playwright/test'
import { abrir, esperarNoTerminal, fotografar } from './abrir'
import { claudeDeMentira } from './claude'
import { abrirComProjeto } from './projeto'

test('V9: conversa, permissão, citação de arquivo, parar e troca para o terminal', async () => {
  const env = claudeDeMentira()
  const { app, tela, dados } = await abrirComProjeto(undefined, env)
  await tela.keyboard.press(process.platform === 'darwin' ? 'Meta+i' : 'Control+Shift+i')
  const campo = tela.getByRole('textbox', { name: /Peça algo ao Claude/ })
  await campo.fill('olhe @bota')
  await tela.getByRole('option', { name: '@src/Botao.tsx' }).waitFor()
  await tela.keyboard.press('Enter')
  await expect(campo).toHaveValue('olhe @src/Botao.tsx ')
  await tela.keyboard.type('por favor')
  await tela.keyboard.press('Enter')
  const conversa = tela.getByRole('log')
  await expect(conversa).toContainText('olhe @src/Botao.tsx por favor')
  await expect(conversa.locator('strong')).toHaveText('negrito')

  // Permissão: nada anda até a resposta, e o cartão da tarefa avisa.
  const cartao = tela.locator('[aria-current=true]')
  const pergunta = conversa.getByRole('group', { name: /Claude quer usar Edit/ })
  await expect(pergunta).toContainText('verde')
  await expect(cartao).toContainText('Claude precisa de você')
  await fotografar(tela, 'v9-permissao')
  await pergunta.getByRole('button', { name: 'Permitir', exact: true }).click()
  await expect(conversa).toContainText('PERMITIDO')
  await expect(cartao).toContainText('Claude terminou')
  await expect(tela.getByText('Claude 56%')).toBeVisible()
  await fotografar(tela, 'v9-chat')

  // Reabrir o app traz a conversa inteira.
  await campo.fill('sem mandar ainda')
  await app.close()
  const outra = await abrir(dados, env)
  await expect(outra.tela.getByRole('log')).toContainText('PERMITIDO')

  await outra.tela.getByRole('button', { name: 'Continuar no terminal' }).click()
  await esperarNoTerminal(outra.tela, '"--resume","sessao-do-chat"')
  await outra.app.close()
})

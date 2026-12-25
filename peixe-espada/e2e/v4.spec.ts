import { expect, test } from '@playwright/test'
import { esperarNoTerminal, esperarShell, fotografar, rodar } from './abrir'
import { claudeDeMentira } from './claude'
import { abrirComProjeto } from './projeto'

test('V4: pedido chega intacto, o estado acompanha e o terminal continua depois', async () => {
  const { app, tela } = await abrirComProjeto(undefined, claudeDeMentira())
  const pedido = 'troque "cinza" por $verde & avise %PATH% `aqui`'
  await tela.keyboard.press('ControlOrMeta+n')
  await tela.getByLabel(/O que o agente deve fazer/).fill(pedido)
  await fotografar(tela, 'v4-nova-tarefa')
  await tela.getByRole('button', { name: 'Criar tarefa' }).click()
  await esperarNoTerminal(tela, 'PRONTO')
  // JSON.stringify dentro do JSON: as aspas do pedido aparecem escapadas.
  await esperarNoTerminal(tela, JSON.stringify(pedido).slice(1, -1))

  const cartao = tela.getByRole('button', { name: /troque/ })
  await expect(cartao).toContainText('Claude trabalhando')
  await tela.keyboard.press('p')
  await expect(cartao).toContainText('Claude precisa de você')
  await fotografar(tela, 'v4-agente')
  await tela.keyboard.press('Escape')
  await expect(cartao).toContainText('Claude aberto')

  // De outra tarefa, o término aparece como não lido.
  await tela.keyboard.press('t')
  await expect(cartao).toContainText('Claude trabalhando')
  await tela.keyboard.press('f')
  await expect(cartao).toContainText('Claude terminou')

  // O agente sai e o terminal vira shell, na pasta da tarefa.
  await tela.keyboard.press('Control+c')
  await esperarShell(tela)
  await rodar(tela, 'echo continuo')
  await esperarNoTerminal(tela, /^continuo$/m)
  await expect(cartao).not.toContainText('Claude')
  await app.close()
})

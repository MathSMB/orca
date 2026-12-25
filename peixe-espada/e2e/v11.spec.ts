import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { abrir, fotografar } from './abrir'
import { claudeDeMentira } from './claude'
import { abrirComProjeto } from './projeto'

const mac = process.platform === 'darwin'

test('V11: busca nas configurações, atalho trocado e agente próprio', async () => {
  const { app, tela, dados } = await abrirComProjeto(undefined, claudeDeMentira())
  await tela.keyboard.press('ControlOrMeta+,')
  const busca = tela.getByLabel('Buscar nas configurações')
  await busca.fill('proxima aba')
  const atalho = tela.getByRole('button', { name: /^Próxima aba:/ })
  await atalho.click()
  // Ocupado: recusa e diz por quem.
  await tela.keyboard.press('ControlOrMeta+p')
  await expect(tela.getByText('Já usado: Ir para arquivo')).toBeVisible()
  await tela.keyboard.press('Alt+x')
  await expect(atalho).toHaveText(mac ? '⌥X' : 'Alt+X')

  await busca.fill('proprio')
  await tela.getByLabel('Nome do agente').fill('Meu agente')
  await tela.getByLabel('Comando do agente').fill('claude --settings "x y" --meu')
  await tela.getByRole('button', { name: 'Agente próprio' }).click()
  await expect(tela.getByRole('button', { name: 'Tirar Meu agente' })).toBeVisible()
  await fotografar(tela, 'v11-config')
  await tela.keyboard.press('Escape')
  await tela.getByRole('button', { name: 'Nova aba' }).click()
  await expect(tela.getByRole('menuitem', { name: 'Meu agente' })).toBeVisible()
  await tela.keyboard.press('Escape')

  await tela.getByRole('button', { name: /Dividir para o lado/ }).click()
  await tela.keyboard.press(mac ? 'Meta+t' : 'Control+Shift+t')
  const segundo = tela.locator('[data-grupo]').last().getByRole('tab')
  await expect(segundo).toHaveCount(2)
  await expect(segundo.last()).toHaveAttribute('aria-selected', 'true')
  await tela.keyboard.press('Alt+x')
  await expect(segundo.first()).toHaveAttribute('aria-selected', 'true')
  await app.close()

  const outra = await abrir(dados)
  await outra.tela.getByRole('button', { name: 'Configurações' }).click()
  await outra.tela.getByLabel('Buscar nas configurações').fill('proxima aba')
  await expect(outra.tela.getByRole('button', { name: /^Próxima aba:/ })).toHaveText(
    mac ? '⌥X' : 'Alt+X'
  )
  await outra.app.close()
})

async function problemas(tela: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page: tela })
    .setLegacyMode(true)
    // O terminal e o editor são bibliotecas com suas próprias regras.
    .exclude('.xterm')
    .exclude('.monaco-editor')
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze()
  return violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.html.slice(0, 140)}`))
}

test('V11: as telas principais seguem as regras de acessibilidade, nos dois temas', async () => {
  const { app, tela } = await abrirComProjeto(undefined, claudeDeMentira())
  for (const tema of ['claro', 'escuro']) {
    await tela.keyboard.press('ControlOrMeta+,')
    await tela.getByRole('combobox', { name: 'Tema' }).selectOption(tema)
    expect.soft(await problemas(tela), `configurações, ${tema}`).toEqual([])
    await tela.keyboard.press('Escape')
    for (const tecla of ['e', 'f', 'g']) {
      await tela.keyboard.press(`ControlOrMeta+Shift+${tecla}`)
      await tela.waitForTimeout(400)
      expect.soft(await problemas(tela), `barra ${tecla}, ${tema}`).toEqual([])
    }
  }
  await tela.keyboard.press(mac ? 'Meta+i' : 'Control+Shift+i')
  await tela.getByRole('textbox', { name: /Peça algo/ }).fill('oi')
  await tela.keyboard.press('Enter')
  await tela.getByRole('button', { name: 'Permitir', exact: true }).waitFor()
  expect.soft(await problemas(tela), 'chat').toEqual([])
  await fotografar(tela, 'v11-chat-escuro')
  await app.close()
})

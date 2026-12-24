import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { abrir, esperarNoTerminal, esperarShell, fotografar, lerTerminal, rodar } from './abrir'
import { abrirComProjeto, criarTarefa } from './projeto'

const windows = process.platform === 'win32'

test('V2: três tarefas do mesmo projeto não se misturam e voltam ao reabrir', async () => {
  const { app, tela, dados, repo } = await abrirComProjeto()
  for (const nome of ['Botão Comprar', 'Cupom', 'Frete grátis']) {
    await criarTarefa(tela, nome)
    await esperarShell(tela)
    await rodar(tela, `echo ${nome.split(' ')[0]} > so-aqui.txt`)
    await rodar(tela, windows ? 'dir -Name' : 'ls -1')
    await esperarNoTerminal(tela, /^so-aqui.txt$/m)
  }
  expect(repo.git('branch', '--format=%(refname:short)').trim().split('\n')).toEqual([
    'botao-comprar',
    'cupom',
    'frete-gratis',
    'main'
  ])
  expect(existsSync(join(repo.pasta, 'so-aqui.txt'))).toBe(false)

  // Trocar de tarefa não mata nem mistura o terminal da outra.
  await tela.getByRole('button', { name: /Botão Comprar/ }).click()
  await rodar(tela, 'cat so-aqui.txt')
  await esperarNoTerminal(tela, /^Botão$/m)
  await fotografar(tela, 'v2-tarefas')

  // Apagar diz o que se perde.
  await tela.getByRole('button', { name: /Cupom/ }).click({ button: 'right' })
  await tela.getByRole('menuitem', { name: 'Apagar tarefa' }).click()
  await expect(tela.getByRole('dialog')).toContainText('1 arquivo sem commit será perdido')
  await fotografar(tela, 'v2-apagar')
  await tela.getByRole('button', { name: 'Apagar tarefa' }).click()
  await expect(tela.getByRole('dialog')).toHaveCount(0)
  await expect(tela.getByRole('button', { name: /Cupom/ })).toHaveCount(0)
  expect(repo.git('branch', '--list', 'cupom')).toBe('')
  await app.close()

  const outra = await abrir(dados)
  await expect(outra.tela.getByRole('button', { name: /Frete grátis/ })).toBeVisible()
  await expect(outra.tela.locator('[aria-current=true]')).toContainText('Botão Comprar')
  await outra.app.close()
})

test('V3: divide, arrasta, fecha e restaura as divisões', async () => {
  const { app, tela, dados } = await abrirComProjeto()
  const grupos = tela.locator('[data-grupo]')
  await rodar(tela, 'echo primeiro')
  await esperarNoTerminal(tela, /^primeiro$/m)
  await tela.getByRole('button', { name: /Dividir para o lado/ }).click()
  await expect(grupos).toHaveCount(2)
  await tela
    .getByRole('button', { name: /Dividir para baixo/ })
    .first()
    .click()
  await tela
    .getByRole('button', { name: /Dividir para baixo/ })
    .last()
    .click()
  await expect(grupos).toHaveCount(4)
  // O que já estava na tela continua lá depois de o painel mudar de lugar.
  await expect.poll(() => lerTerminal(tela, '[data-terminal]')).toContain('primeiro')
  await tela.waitForTimeout(600)
  await fotografar(tela, 'v3-grade')

  // Arrastar a aba do primeiro grupo para o centro do último junta os dois.
  await tela.getByRole('tab').first().dragTo(grupos.last().locator('[data-terminal]'))
  await expect(grupos).toHaveCount(3)
  await expect(grupos.last().getByRole('tab')).toHaveCount(2)
  await tela.keyboard.press(process.platform === 'darwin' ? 'Meta+w' : 'Control+Shift+w')
  await expect(tela.getByRole('tab')).toHaveCount(3)
  await tela.waitForTimeout(500)
  await app.close()

  const outra = await abrir(dados)
  await expect(outra.tela.locator('[data-grupo]')).toHaveCount(3)
  await outra.app.close()
})

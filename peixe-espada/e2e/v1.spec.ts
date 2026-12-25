import { expect, test } from '@playwright/test'
import { abrir, esperarNoTerminal, fotografar, lerTerminal, rodar } from './abrir'
import { abrirComProjeto } from './projeto'

const windows = process.platform === 'win32'

test('V1: terminal digita, cola, segura muita saída e avisa ao fechar', async () => {
  const { app, tela } = await abrirComProjeto()
  await expect(tela).toHaveTitle('Peixe-espada')
  expect(await tela.evaluate(() => 'require' in window || 'process' in window)).toBe(false)

  await rodar(tela, 'echo a$(1+1)b'.replace('$(1+1)', windows ? '$(1+1)' : '$((1+1))'))
  await esperarNoTerminal(tela, 'a2b')

  // Várias linhas coladas esperam o Enter, em vez de rodar uma a uma.
  const area = (texto: string) =>
    app.evaluate(({ clipboard }, valor) => clipboard.writeText(valor), texto)
  await area('echo uma\necho duas')
  await tela.keyboard.press('ControlOrMeta+v')
  await esperarNoTerminal(tela, 'echo duas')
  expect(await lerTerminal(tela)).not.toMatch(/^uma$/m)
  await tela.keyboard.press('Enter')
  await esperarNoTerminal(tela, /^duas$/m)
  await fotografar(tela, 'v1-terminal')

  // Ctrl+C sem seleção interrompe.
  await rodar(tela, windows ? 'Start-Sleep 60' : 'sleep 60')
  await tela.waitForTimeout(800)
  await tela.keyboard.press('Control+c')
  // O PowerShell descarta o que foi digitado enquanto ele se recupera da interrupção.
  await tela.waitForTimeout(1000)
  await rodar(tela, 'echo voltei')
  await esperarNoTerminal(tela, /^voltei$/m)

  // Muita saída não trava a janela.
  const inicio = Date.now()
  await rodar(
    tela,
    windows ? '(1..100000 | % { "linha $_" }) -join "`n"' : 'seq -f "linha %.0f" 1 100000'
  )
  await esperarNoTerminal(tela, /^linha 100000$/m)
  console.log(`100 mil linhas em ${Date.now() - inicio} ms`)

  // Fechar com algo rodando pergunta; cancelar mantém tudo.
  await rodar(tela, windows ? 'ping -n 60 127.0.0.1' : 'sleep 60')
  await tela.waitForTimeout(1500)
  await app.evaluate(({ dialog }) => {
    const perguntas: string[] = []
    Object.assign(globalThis, { perguntas })
    dialog.showMessageBox = (async (_janela: unknown, opcoes: { detail: string }) => {
      perguntas.push(opcoes.detail)
      return { response: perguntas.length === 1 ? 2 : 1, checkboxChecked: false }
    }) as never
  })
  const janela = await app.browserWindow(tela)
  await janela.evaluate((j) => j.close())
  const perguntas = () =>
    app.evaluate(() => (globalThis as unknown as { perguntas: string[] }).perguntas)
  await expect.poll(perguntas, { timeout: 8000 }).toHaveLength(1)
  expect((await perguntas())[0]).toContain('Um terminal está trabalhando')
  await expect(tela.locator('[data-terminal]')).toBeVisible()
  const fechou = app.waitForEvent('close')
  await janela.evaluate((j) => j.close())
  await fechou
})

test('V1: idioma e tema mudam na hora e ficam guardados', async () => {
  const primeiro = await abrir()
  await primeiro.tela.getByRole('button', { name: 'Tema' }).click()
  await primeiro.tela.getByRole('menuitemradio', { name: 'Claro' }).click()
  await primeiro.tela.getByRole('button', { name: 'Idioma' }).click()
  await primeiro.tela.getByRole('menuitemradio', { name: 'English' }).click()
  await expect(primeiro.tela.getByRole('button', { name: 'Theme' })).toBeVisible()
  await fotografar(primeiro.tela, 'v1-claro')
  await primeiro.app.close()
  const segundo = await abrir(primeiro.dados)
  await expect(segundo.tela.getByRole('button', { name: 'Theme' })).toBeVisible()
  expect(
    await segundo.tela.evaluate(() => matchMedia('(prefers-color-scheme: light)').matches)
  ).toBe(true)
  await segundo.app.close()
})

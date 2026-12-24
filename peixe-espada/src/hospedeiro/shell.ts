import { posix, win32 } from 'node:path'

export interface Shell {
  caminho: string
  args: string[]
  nome: string
}

interface Maquina {
  plataforma: NodeJS.Platform
  env: Record<string, string | undefined>
  existe: (caminho: string) => boolean
}

const nomesWindows: Record<string, string> = {
  'pwsh.exe': 'PowerShell 7',
  'powershell.exe': 'Windows PowerShell',
  'cmd.exe': 'cmd'
}

function noWindows({ env, existe }: Maquina): string {
  const ler = (nome: string) =>
    env[nome] ?? Object.entries(env).find(([n]) => n.toLowerCase() === nome.toLowerCase())?.[1]
  const raiz = ler('SystemRoot') ?? 'C:\\Windows'
  const noCaminho = (ler('Path') ?? '')
    .split(';')
    .map((pasta) => pasta.trim().replace(/^"|"$/g, ''))
    // Em WindowsApps ficam atalhos da loja: parecem o programa, mas não abrem num terminal.
    .filter((pasta) => pasta && !/\\WindowsApps\\?$/i.test(pasta))
    .map((pasta) => win32.join(pasta, 'pwsh.exe'))
  const candidatos = [
    ...noCaminho,
    win32.join(ler('ProgramFiles') ?? 'C:\\Program Files', 'PowerShell', '7', 'pwsh.exe'),
    win32.join(raiz, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  ]
  return candidatos.find(existe) ?? ler('ComSpec') ?? win32.join(raiz, 'System32', 'cmd.exe')
}

export function escolherShell(maquina: Maquina): Shell {
  if (maquina.plataforma === 'win32') {
    const caminho = noWindows(maquina)
    const arquivo = win32.basename(caminho).toLowerCase()
    return {
      caminho,
      args: arquivo === 'cmd.exe' ? [] : ['-NoLogo'],
      nome: nomesWindows[arquivo] ?? arquivo
    }
  }
  const mac = maquina.plataforma === 'darwin'
  const doUsuario = maquina.env.SHELL
  const padrao = mac ? '/bin/zsh' : '/bin/bash'
  const caminho =
    [doUsuario, padrao].find((c): c is string => !!c && maquina.existe(c)) ?? '/bin/sh'
  // No Mac, app aberto pelo ícone não recebe o PATH do usuário; o modo de login o carrega.
  return { caminho, args: mac ? ['-l'] : [], nome: posix.basename(caminho) }
}

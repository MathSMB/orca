# Só para uma máquina descartável do GitHub: finge um Orca instalado, instala, abre e desinstala o Peixe-espada.
$ErrorActionPreference = 'Stop'
if (-not $env:GITHUB_ACTIONS) { throw 'Este teste instala e desinstala programas; roda só no GitHub.' }

function Conferir($condicao, $texto) {
  if (-not $condicao) { throw "FALHOU: $texto" }
  Write-Host "ok  $texto"
}
function Esperar($texto, $segundos, $teste) {
  $fim = (Get-Date).AddSeconds($segundos)
  while (-not (& $teste)) {
    if ((Get-Date) -gt $fim) { throw "FALHOU depois de $segundos s: $texto" }
    Start-Sleep -Milliseconds 500
  }
  Write-Host "ok  $texto"
}

$marcas = @(
  "$env:APPDATA\orca\orca-data.json",
  "$env:USERPROFILE\.orca\linear-token.enc",
  "$env:USERPROFILE\.orca\agent-hooks\de-teste.cmd",
  "$env:LOCALAPPDATA\Orca\daemon-host\de-teste.txt",
  "$env:LOCALAPPDATA\Orca\install.lock"
)
foreach ($marca in $marcas) {
  New-Item -ItemType Directory -Force (Split-Path $marca) | Out-Null
  Set-Content -Path $marca -Value 'do Orca'
}
$falso = "$env:RUNNER_TEMP\orca-terminal-daemon.exe"
Copy-Item "$env:SystemRoot\System32\ping.exe" $falso
$terminalDoOrca = Start-Process $falso -ArgumentList '-n 900 127.0.0.1' -PassThru -WindowStyle Hidden

function ConferirOrca($quando) {
  Conferir (-not $terminalDoOrca.HasExited) "$quando, o terminal do Orca continua vivo"
  foreach ($marca in $marcas) {
    Conferir ((Test-Path $marca) -and (Get-Content $marca -Raw).Trim() -eq 'do Orca') "$quando, intacto: $marca"
  }
}

$instalador = Start-Process 'dist\Peixe-espada-Instalador.exe' -ArgumentList '/S' -PassThru -Wait
Conferir ($instalador.ExitCode -eq 0) 'o instalador terminou sem erro'
$app = Get-ChildItem "$env:LOCALAPPDATA\Programs", $env:ProgramFiles -Filter 'Peixe-espada.exe' -Recurse -Depth 2 -ErrorAction SilentlyContinue |
  Select-Object -First 1
Conferir ($null -ne $app) "instalado em $($app.DirectoryName)"
ConferirOrca 'depois de instalar'

$env:ORCA_BACKGROUND_LAUNCH = '1'
$aberto = Start-Process $app.FullName -PassThru
Esperar 'o app criou a pasta de dados dele' 90 { Test-Path "$env:APPDATA\peixe-espada\orca-runtime.json" }
$comando = Join-Path $app.DirectoryName 'resources\bin\orca.exe'
Esperar 'o comando de terminal conversa com o nosso app' 60 {
  $estado = & $comando status --json 2>$null | Out-String
  $estado -match '"running":\s*true'
}
Conferir (-not $aberto.HasExited) 'o app continua aberto'
ConferirOrca 'com o app aberto'

Get-Process 'Peixe-espada' -ErrorAction SilentlyContinue | Stop-Process -Force
$desinstalador = Get-ChildItem $app.DirectoryName -Filter 'Uninstall*.exe' | Select-Object -First 1
Start-Process $desinstalador.FullName -ArgumentList '/S' -Wait
Esperar 'o app foi desinstalado' 60 { -not (Test-Path $app.FullName) }
ConferirOrca 'depois de desinstalar'
Stop-Process -Id $terminalDoOrca.Id -Force

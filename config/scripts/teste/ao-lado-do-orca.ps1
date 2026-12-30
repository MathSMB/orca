# Só para uma máquina descartável do GitHub: finge um Orca instalado e abre a versão de teste ao lado dele.
$ErrorActionPreference = 'Stop'
if (-not $env:GITHUB_ACTIONS) { throw 'Este teste cria arquivos falsos do Orca; roda só no GitHub.' }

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
  "$env:LOCALAPPDATA\Orca\install.lock",
  "$env:USERPROFILE\.orca\settings.json",
  "$env:USERPROFILE\orca\workspaces\de-teste.txt"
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

$pasta = Join-Path $env:RUNNER_TEMP 'pasta com espaco'
Copy-Item 'dist\win-unpacked' $pasta -Recurse
$app = Join-Path $pasta 'Orca Teste.exe'
Conferir (Test-Path $app) 'a pasta tem o Orca Teste.exe'
Conferir (-not (Test-Path (Join-Path $pasta 'resources\app-update.yml'))) 'sem endereço de atualização'

$env:ORCA_BACKGROUND_LAUNCH = '1'
$aberto = Start-Process $app -PassThru
Esperar 'o app criou a pasta de dados dele' 90 { Test-Path "$env:APPDATA\orca-teste\orca-runtime.json" }
$comando = Join-Path $pasta 'resources\bin\orca.exe'
Esperar 'o comando de terminal conversa com a versão de teste' 60 {
  $estado = & $comando status --json 2>$null | Out-String
  $estado -match '"running":\s*true'
}
Start-Sleep -Seconds 15
Conferir (-not $aberto.HasExited) 'o app continua aberto'
ConferirOrca 'com o app aberto'
$link = (Get-ItemProperty 'HKCU:\Software\Classes\orca\shell\open\command' -ErrorAction SilentlyContinue).'(default)'
Conferir (-not $link) 'os links orca:// continuam com o Orca'
Write-Host 'Pastas criadas:'
Get-ChildItem $env:APPDATA, $env:LOCALAPPDATA, $env:USERPROFILE -Force | Where-Object Name -match 'orca' | ForEach-Object { Write-Host "  $($_.FullName)" }
Get-ChildItem "$env:USERPROFILE\.orca" -Recurse -Force | ForEach-Object { Write-Host "  .orca: $($_.FullName)" }
Get-Process 'Orca Teste' -ErrorAction SilentlyContinue | Stop-Process -Force
Stop-Process -Id $terminalDoOrca.Id -Force

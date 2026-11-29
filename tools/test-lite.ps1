param(
  [string]$Node = ''
)

$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($Node)) {
  $candidates = @(@(
    'D:\DevEco Studio\tools\node\node.exe',
    (Get-Command node -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source)
  ) | Where-Object { $_ -and (Test-Path -LiteralPath $_) })

  if ($candidates.Count -eq 0) {
    throw 'Node.js is required. Pass its path with -Node.'
  }
  $Node = $candidates[0]
}

Push-Location (Split-Path -Parent $PSScriptRoot)
try {
  & $Node 'lite\tests\run-tests.mjs'
  if ($LASTEXITCODE -ne 0) {
    throw "Lite tests failed with exit code $LASTEXITCODE"
  }
} finally {
  Pop-Location
}

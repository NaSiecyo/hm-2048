param(
  [string]$DevEcoHome = 'D:\DevEco Studio',
  [ValidateSet('debug', 'release')]
  [string]$BuildMode = 'debug'
)

$ErrorActionPreference = 'Stop'

$node = Join-Path $DevEcoHome 'tools\node\node.exe'
$hvigor = Join-Path $DevEcoHome 'tools\hvigor\bin\hvigorw.js'
$javaHome = Join-Path $DevEcoHome 'jbr'
$sdkHome = Join-Path $DevEcoHome 'sdk'

foreach ($path in @($node, $hvigor, $javaHome, $sdkHome)) {
  if (-not (Test-Path -LiteralPath $path)) {
    throw "DevEco Studio component not found: $path"
  }
}

$env:DEVECO_SDK_HOME = $sdkHome
$env:JAVA_HOME = $javaHome
$env:Path = (Join-Path $javaHome 'bin') + ';' + $env:Path

$lite = Join-Path (Split-Path -Parent $PSScriptRoot) 'lite'
if (-not (Test-Path -LiteralPath $lite)) {
  throw "Lite Wearable project not found: $lite"
}

Push-Location $lite
try {
  & $node $hvigor --mode module -p product=default -p module=entry@default `
    -p buildMode=$BuildMode assembleHap --no-daemon
  if ($LASTEXITCODE -ne 0) {
    throw "hvigor exited with code $LASTEXITCODE"
  }
} finally {
  Pop-Location
}

$hap = Join-Path $lite 'entry\build\default\outputs\default\entry-default-unsigned.hap'
if (Test-Path -LiteralPath $hap) {
  Write-Host ""
  Write-Host "Lite HAP: $hap" -ForegroundColor Green
} else {
  throw "Build finished but HAP was not found: $hap"
}

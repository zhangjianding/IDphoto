$ErrorActionPreference = 'Stop'
$serviceDirectory = Join-Path $PSScriptRoot 'image-service'
$localConfig = Join-Path $PSScriptRoot 'miniprogram/utils/config.js'
if (!(Test-Path -LiteralPath $localConfig)) {
    $route = Get-NetRoute -DestinationPrefix '0.0.0.0/0' | Sort-Object RouteMetric | Select-Object -First 1
    $address = if ($route) { Get-NetIPAddress -InterfaceIndex $route.InterfaceIndex -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '169.254.*' } | Select-Object -First 1 -ExpandProperty IPAddress }
    if (!$address) { $address = '127.0.0.1' }
    $settings = @{ segmentationUrl = 'http://127.0.0.1:8765/segment'; lanUrl = "http://${address}:8765/segment"; devKey = [guid]::NewGuid().ToString('N') } | ConvertTo-Json
    Set-Content -LiteralPath $localConfig -Value "module.exports = $settings" -Encoding utf8
}
$modelDirectory = Join-Path $serviceDirectory 'models/onnx-community/BiRefNet-portrait-ONNX'
$onnxDirectory = Join-Path $modelDirectory 'onnx'
New-Item -ItemType Directory -Force -Path $onnxDirectory | Out-Null

$modelFile = Join-Path $onnxDirectory 'model_fp16.onnx'
$expectedHash = '4C05930C0B6F1418D02EB1DE81C46FE37638BA54F5A93ADEB5C674521DB10110'
if (!(Test-Path -LiteralPath $modelFile) -or (Get-FileHash -LiteralPath $modelFile -Algorithm SHA256).Hash -ne $expectedHash) {
    $temporaryModel = Join-Path $onnxDirectory 'model_fp16.download'
    Write-Host '正在下载人像分割模型，约 490 MB，下载中断后可重新运行继续。'
    & curl.exe --fail --location --retry 5 --retry-all-errors --continue-at - --output $temporaryModel 'https://hf-mirror.com/onnx-community/BiRefNet-portrait-ONNX/resolve/main/onnx/model_fp16.onnx'
    if ($LASTEXITCODE -ne 0) { throw '模型下载失败，请重新运行脚本继续下载' }
    if ((Get-FileHash -LiteralPath $temporaryModel -Algorithm SHA256).Hash -ne $expectedHash) { throw '模型校验失败' }
    Move-Item -LiteralPath $temporaryModel -Destination $modelFile -Force
}
foreach ($modelConfig in @('config.json', 'preprocessor_config.json')) {
    $configFile = Join-Path $modelDirectory $modelConfig
    if (!(Test-Path -LiteralPath $configFile)) {
        Invoke-WebRequest -Uri "https://hf-mirror.com/onnx-community/BiRefNet-portrait-ONNX/resolve/main/$modelConfig" -OutFile $configFile
    }
}
Push-Location $serviceDirectory
try {
    if (!(Test-Path -LiteralPath 'node_modules/@huggingface/transformers')) { npm install }
    node server.mjs
} finally {
    Pop-Location
}

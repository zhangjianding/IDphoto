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
$modelDirectory = Join-Path $serviceDirectory 'models/Xenova/modnet'
$onnxDirectory = Join-Path $modelDirectory 'onnx'
New-Item -ItemType Directory -Force -Path $onnxDirectory | Out-Null

$modelFile = Join-Path $onnxDirectory 'model_quantized.onnx'
$expectedHash = '92E49898C3E05A6D7A944FC67A8CB87C4AAD754FFB6EBD949528C7D1105FEE3A'
if (!(Test-Path -LiteralPath $modelFile) -or (Get-FileHash -LiteralPath $modelFile -Algorithm SHA256).Hash -ne $expectedHash) {
    $temporaryModel = Join-Path $onnxDirectory 'model_quantized.download'
    Invoke-WebRequest -Uri 'https://hf-mirror.com/Xenova/modnet/resolve/main/onnx/model_quantized.onnx' -OutFile $temporaryModel
    if ((Get-FileHash -LiteralPath $temporaryModel -Algorithm SHA256).Hash -ne $expectedHash) { throw '模型校验失败' }
    Move-Item -LiteralPath $temporaryModel -Destination $modelFile -Force
}
foreach ($modelConfig in @('config.json', 'preprocessor_config.json')) {
    $configFile = Join-Path $modelDirectory $modelConfig
    if (!(Test-Path -LiteralPath $configFile)) {
        Invoke-WebRequest -Uri "https://huggingface.co/Xenova/modnet/resolve/main/$modelConfig" -OutFile $configFile
    }
}
Push-Location $serviceDirectory
try {
    if (!(Test-Path -LiteralPath 'node_modules/@huggingface/transformers')) { npm install }
    node server.mjs
} finally {
    Pop-Location
}

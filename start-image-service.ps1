param(
    [ValidateSet('fast', 'quality')]
    [string]$Profile = 'fast'
)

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
if ($Profile -eq 'fast') {
    $modelDirectory = Join-Path $serviceDirectory 'models/shozebDev/birefnet-lite-512-onnx'
    $onnxDirectory = Join-Path $modelDirectory 'onnx'
    New-Item -ItemType Directory -Force -Path $onnxDirectory | Out-Null
    $modelFile = Join-Path $onnxDirectory 'model_fp16.onnx'
    $expectedHash = 'CDCC278AB17011C8507C83F368935527A7CDE826DEC4DFF7F3DC6E18474F4A81'
    if (!(Test-Path -LiteralPath $modelFile) -or (Get-FileHash -LiteralPath $modelFile -Algorithm SHA256).Hash -ne $expectedHash) {
        $temporaryModel = Join-Path $onnxDirectory 'model_fp16.download'
        $modelUrl = 'https://huggingface.co/shozebDev/birefnet-lite-512-onnx/resolve/a1ef059c89d8982b4b5f801915024d8e2d55ea87/onnx/model_fp16.onnx'
        $downloadArguments = @('--fail', '--location', '--retry', '5', '--retry-all-errors', '--continue-at', '-', '--output', $temporaryModel)
        $proxy = [System.Net.WebRequest]::DefaultWebProxy.GetProxy([uri]$modelUrl)
        if ($proxy.Host -ne 'huggingface.co') { $downloadArguments += @('--proxy', $proxy.AbsoluteUri) }
        Write-Host '正在下载轻量人像模型，约 98 MB。'
        & curl.exe @downloadArguments $modelUrl
        if ($LASTEXITCODE -ne 0) { throw '模型下载失败，请重新运行脚本继续下载' }
        if ((Get-FileHash -LiteralPath $temporaryModel -Algorithm SHA256).Hash -ne $expectedHash) { throw '模型校验失败' }
        Move-Item -LiteralPath $temporaryModel -Destination $modelFile -Force
    }
    foreach ($modelConfig in @('config.json', 'preprocessor_config.json')) {
        Copy-Item -LiteralPath (Join-Path $serviceDirectory "model-config/fast/$modelConfig") -Destination (Join-Path $modelDirectory $modelConfig) -Force
    }
} else {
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
}
Push-Location $serviceDirectory
$previousProfile = $env:IDPHOTO_MODEL_PROFILE
try {
    if (!(Test-Path -LiteralPath 'node_modules/@huggingface/transformers')) { npm install }
    $env:IDPHOTO_MODEL_PROFILE = $Profile
    node server.mjs
} finally {
    $env:IDPHOTO_MODEL_PROFILE = $previousProfile
    Pop-Location
}

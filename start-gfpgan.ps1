param(
    [ValidateSet('auto', 'cpu', 'cuda')]
    [string]$Device = 'auto',
    [string]$Python = '.tools/gfpgan-venv/Scripts/python.exe'
)
$ErrorActionPreference = 'Stop'
$pythonPath = if ([System.IO.Path]::IsPathRooted($Python)) { $Python } else { Join-Path $PSScriptRoot $Python }
if (!(Test-Path -LiteralPath $pythonPath)) { throw '请先创建 Python 3.10 环境并按 README 安装 GFPGAN 依赖。' }
$directory = Join-Path $PSScriptRoot 'image-service/models/gfpgan'
New-Item -ItemType Directory -Force -Path $directory | Out-Null
$weights = Join-Path $directory 'GFPGANv1.4.pth'
if (!(Test-Path -LiteralPath $weights)) {
    $temporary = "$weights.download"
    & curl.exe --fail --location --retry 5 --continue-at - --output $temporary 'https://github.com/TencentARC/GFPGAN/releases/download/v1.3.0/GFPGANv1.4.pth'
    if ($LASTEXITCODE -ne 0) { throw 'GFPGAN 权重下载失败' }
    if ((Get-FileHash -LiteralPath $temporary -Algorithm SHA256).Hash -ne 'E2CD4703AB14F4D01FD1383A8A8B266F9A5833DACEE8E6A79D3BF21A1B6BE5AD') { throw 'GFPGAN 权重校验失败' }
    Move-Item -LiteralPath $temporary -Destination $weights
}
$previousDevice = $env:IDPHOTO_GFPGAN_DEVICE
try {
    $env:IDPHOTO_GFPGAN_DEVICE = $Device
    & $pythonPath (Join-Path $PSScriptRoot 'image-service/gfpgan-worker.py')
    if ($LASTEXITCODE -ne 0) { throw 'GFPGAN 服务退出' }
} finally { $env:IDPHOTO_GFPGAN_DEVICE = $previousDevice }

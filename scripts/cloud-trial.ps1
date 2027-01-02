$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$remote = 'zhangjianding@82.156.127.47'
function Check-LastCommand {
    if ($LASTEXITCODE -ne 0) { throw "Command failed ($LASTEXITCODE)" }
}
ssh $remote 'umask 077; mkdir -p ~/idphoto-trial/image-service ~/idphoto-trial/miniprogram/utils'
Check-LastCommand
$files = Get-ChildItem image-service -File | Where-Object { $_.Extension -eq '.mjs' -or $_.Name -in @('package.json','package-lock.json') }
scp @($files.FullName) "${remote}:idphoto-trial/image-service/"
Check-LastCommand
Get-Content scripts/centos7-trial.sh -Raw -Encoding utf8 | ForEach-Object { $_.Replace("`r",'') } | ssh $remote "tr -d '\r' > ~/idphoto-trial/run.sh && bash -n ~/idphoto-trial/run.sh"
Check-LastCommand
$cloudConfig = node -e "const c=require('./miniprogram/utils/config.js'); if(!c.devKey)process.exit(1); c.segmentationUrl=c.lanUrl='http://127.0.0.1:8766/segment';console.log('module.exports = '+JSON.stringify({segmentationUrl:c.segmentationUrl,lanUrl:c.lanUrl,devKey:c.tencentKey||c.devKey}))"
Check-LastCommand
$cloudConfig | ssh $remote 'umask 077; cat > ~/idphoto-trial/miniprogram/utils/config.js'
Check-LastCommand
ssh -t -o ExitOnForwardFailure=yes -L 127.0.0.1:8767:127.0.0.1:8766 $remote 'bash ~/idphoto-trial/run.sh'

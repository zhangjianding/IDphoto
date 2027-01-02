#!/bin/bash
# Private, foreground smoke test only. Run as the SSH account.
set -euo pipefail
umask 077
cd "$HOME/idphoto-trial"
test "$(id -u)" != 0
test "$(uname -m)" = x86_64
mkdir -p runtime/{root,node} miniprogram/utils
fetch() {
  if ! echo "$2  $1" | sha256sum -c - >/dev/null 2>&1; then
    curl -fSL --retry 3 --connect-timeout 15 "$3" -o "$1.part"
    echo "$2  $1.part" | sha256sum -c -
    mv "$1.part" "$1"
  fi
}
cd runtime
fetch base.tgz 997399beda0c27d3cc2a94b3fafbce03dee5fef2550e09fb1c66805a0aa432a2 https://cdimage.ubuntu.com/ubuntu-base/releases/22.04/release/ubuntu-base-22.04.4-base-amd64.tar.gz
fetch node.tar.xz d97f6cf3dcda8aac8401ffc168b0e6b6debb387a10816752e40e4bc88de33fa2 https://nodejs.org/dist/v22.24.0/node-v22.24.0-linux-x64.tar.xz
tar -xzf base.tgz -C root --no-same-owner --wildcards 'usr/lib/x86_64-linux-gnu/*'
tar -xJf node.tar.xz -C node --strip-components=1
lib="$PWD/root/usr/lib/x86_64-linux-gnu"
bin="$PWD/node"
run_node() {
  "$lib/ld-linux-x86-64.so.2" --library-path "$lib" "$bin/bin/node" "$@"
}
run_node -v
cd ../image-service
model=shozebDev/birefnet-lite-512-onnx
mkdir -p models/shozebDev
if [ ! -e "models/$model" ]; then
  ln -s "$HOME/idphoto-staging-2443072/image-service/models/$model" "models/$model"
fi
echo "cdcc278ab17011c8507c83f368935527a7cde826dec4dff7f3dc6e18474f4a81  models/$model/onnx/model_fp16.onnx" | sha256sum -c -
if [ ! -f .installed ] || ! cmp -s package-lock.json .installed; then
  run_node "$bin/lib/node_modules/npm/bin/npm-cli.js" ci --omit=dev --ignore-scripts --no-audit --no-fund
  run_node -e "require('sharp'); require('onnxruntime-node')"
  cp package-lock.json .installed
fi
# Use only the local listener in the disposable copy.
sed '/^const lanServer =/d; /^lanServer\./d' server.mjs > trial.mjs
grep -q "server.listen(.*'127.0.0.1'" trial.mjs
if grep -q lanServer trial.mjs; then exit 1; fi
export IDPHOTO_MODEL_PROFILE=fast IDPHOTO_THREADS=1 OMP_NUM_THREADS=1
if [ -f models/Xenova/modnet/onnx/model_quantized.onnx ]; then
  echo '92e49898c3e05a6d7a944fc67a8cb87c4aad754ffb6ebd949528c7d1105fee3a  models/Xenova/modnet/onnx/model_quantized.onnx' | sha256sum -c -
  sed "s|shozebDev/birefnet-lite-512-onnx|Xenova/modnet|;s/dtype: 'fp16'/dtype: 'q8'/" portrait-matting.mjs > trial-matting.mjs
  sed -i 's/portrait-matting.mjs/trial-matting.mjs/' trial.mjs
  echo 'Using MODNet q8 for the 2GB trial'
fi
awk '/MemAvailable:/ {if ($2 < 1200000) {print "Insufficient free RAM"; exit 1}}' /proc/meminfo
ulimit -c 0
exec nice -n 15 "$lib/ld-linux-x86-64.so.2" --library-path "$lib" "$bin/bin/node" trial.mjs

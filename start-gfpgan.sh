#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")" && pwd)"
python="${IDPHOTO_PYTHON:-$root/.tools/gfpgan-venv/bin/python}"
weights="$root/image-service/models/gfpgan/GFPGANv1.4.pth"
mkdir -p "$(dirname "$weights")"
if [[ ! -f "$weights" ]]; then
  curl --fail --location --retry 5 --continue-at - --output "$weights.download" \
    https://github.com/TencentARC/GFPGAN/releases/download/v1.3.0/GFPGANv1.4.pth
  echo "e2cd4703ab14f4d01fd1383a8a8b266f9a5833dacee8e6a79d3bf21a1b6be5ad  $weights.download" | sha256sum --check
  mv "$weights.download" "$weights"
fi
export IDPHOTO_GFPGAN_DEVICE="${IDPHOTO_GFPGAN_DEVICE:-cpu}"
exec "$python" "$root/image-service/gfpgan-worker.py"

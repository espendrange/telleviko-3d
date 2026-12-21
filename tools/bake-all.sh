#!/usr/bin/env bash
# The whole bake: export the flat from the running page (port 8765), bake the sky's and the lamps' light in Blender
# (Cycles on the GPU, about 7 minutes), and write bake/sky.webp and bake/lamps.webp for the page.
#   BLENDER=path/to/blender.exe SAMPLES=2048 tools/bake-all.sh
# Re-run after changing the flat's walls, floors or ceilings: the page ignores a bake made for a different flat.
set -e
cd "$(dirname "$0")/.."
BLENDER=${BLENDER:-$LOCALAPPDATA/blender-portable/blender-5.3.1-windows-x64/blender.exe}
node tools/bake-export.mjs
for k in sky lamps; do "$BLENDER" -b --factory-startup -P tools/bake.py -- $k "${SAMPLES:-2048}" | grep -i "baked\|error"; done
py -3 -c "
from PIL import Image
for k in ('sky', 'lamps'): Image.open(f'bake/{k}.png').convert('RGB').save(f'bake/{k}.webp', 'WEBP', quality=92, method=6)
"
ls -la bake/*.webp

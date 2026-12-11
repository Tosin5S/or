#!/usr/bin/env bash
# One-command headless Blender HD-2D asset bakery for One Ring (Tosin5S/or).
#
# Usage:
#   ./tools/blender/bake_all.sh                      # Fast EEVEE preview bake (all packs)
#   ./tools/blender/bake_all.sh --hq                 # Raytraced Cycles HD bake (all packs)
#   ./tools/blender/bake_all.sh --hq --export-glb    # Also export .glb files for future 3D use
#   ./tools/blender/bake_all.sh --only units         # Bake only one pack: units|bosses|buildings|terrain

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
OUT_DIR="${REPO_ROOT}/assets/blender"

if ! command -v blender >/dev/null 2>&1; then
  echo "Error: 'blender' was not found in PATH."
  echo "Install Blender 3.6 LTS or 4.x first, e.g.:"
  echo "  sudo apt update && sudo apt install -y blender"
  echo "  (or download from https://www.blender.org/download/)"
  exit 1
fi

ONLY="all"
PASSTHROUGH=()

while [[ $# -gt 0 ]]; do
  case "$1" in
    --only)
      ONLY="${2:-all}"
      shift 2
      ;;
    --out)
      OUT_DIR="$2"
      shift 2
      ;;
    *)
      PASSTHROUGH+=("$1")
      shift
      ;;
  esac
done

mkdir -p "${OUT_DIR}"

run_pack() {
  local script="$1"
  echo ""
  echo "=== [One Ring Blender Studio] Running ${script} ==="
  blender --background --factory-startup --python-exit-code 1 --python "${SCRIPT_DIR}/${script}" -- --out "${OUT_DIR}" "${PASSTHROUGH[@]}"
}

case "${ONLY}" in
  units)
    run_pack "bake_units.py"
    ;;
  archetypes)
    run_pack "bake_archetypes.py"
    ;;
  bosses)
    run_pack "bake_bosses.py"
    ;;
  buildings)
    run_pack "bake_buildings.py"
    ;;
  terrain)
    run_pack "bake_terrain_and_vfx.py"
    ;;
  mounts)
    run_pack "bake_mounts_and_elements.py"
    ;;
  glb)
    run_pack "export_glb_pack.py"
    ;;
  all)
    run_pack "bake_units.py"
    run_pack "bake_archetypes.py"
    run_pack "bake_bosses.py"
    run_pack "bake_buildings.py"
    run_pack "bake_terrain_and_vfx.py"
    run_pack "bake_mounts_and_elements.py"
    run_pack "export_glb_pack.py"
    ;;
  *)
    echo "Unknown --only target '${ONLY}'. Expected: all | units | archetypes | bosses | buildings | terrain | mounts | glb"
    exit 1
    ;;
esac

echo ""
echo "Done! Manifest written to: ${OUT_DIR}/manifest.json"
echo "Reload One Ring in your browser to see the baked HD-2D Blender assets live."

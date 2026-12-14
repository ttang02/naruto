#!/usr/bin/env bash
# Installs the local toolchain for scripts/hero-assets/generate.py into .gen3d/
# (git-ignored): PyTorch with CUDA, TripoSR (MIT) and its weights, rembg.
# About 5 GB. Run from the repository root:  bash scripts/hero-assets/setup.sh
#
# PyTorch is pinned to 2.7.1 + CUDA 11.8 because that build still ships kernels
# for Pascal cards (GTX 10xx); newer builds dropped them. The folder sits at the
# repository root because Windows refuses PyTorch's deepest paths under a long
# prefix (MAX_PATH).
set -euo pipefail
G="$(pwd)/.gen3d"
mkdir -p "$G"
[ -d "$G/venv" ] || python -m venv "$G/venv"
if [ -x "$G/venv/Scripts/python.exe" ]; then PY="$G/venv/Scripts/python.exe"; else PY="$G/venv/bin/python"; fi
"$PY" -m pip install -q --upgrade pip
"$PY" -m pip install -q torch==2.7.1 --index-url https://download.pytorch.org/whl/cu118
[ -d "$G/TripoSR" ] || git clone -q --depth 1 https://github.com/VAST-AI-Research/TripoSR "$G/TripoSR"
"$PY" -m pip install -q omegaconf Pillow einops "transformers>=4.40,<4.50" trimesh huggingface-hub \
  imageio xatlas PyMCubes fast-simplification "rembg[gpu]" onnxruntime
# TripoSR imports torchmcubes, a C++/CUDA extension that needs a compiler.
# This stand-in does the same job with PyMCubes, which ships wheels.
SITE="$("$PY" -c 'import site; print(site.getsitepackages()[-1])')"
cp "$(dirname "$0")/torchmcubes_shim.py" "$SITE/torchmcubes.py"
"$PY" -c "from huggingface_hub import hf_hub_download as d; [d('stabilityai/TripoSR', f, local_dir=r'$G/weights') for f in ('config.yaml', 'model.ckpt')]"
"$PY" -c "import torch; print('torch', torch.__version__, 'CUDA', torch.cuda.is_available())"

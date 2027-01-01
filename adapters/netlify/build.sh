#!/bin/sh
# Installs the pinned Blood compiler and builds the WebAssembly module.
set -eu

BLOOD_VERSION=0.0.30

# Some images only ship versioned tool names (clang-18, wasm-ld-18).
TOOLS="$PWD/build/tools"
mkdir -p "$TOOLS"
for tool in clang wasm-ld; do
  command -v "$tool" >/dev/null 2>&1 && continue
  for version in 20 19 18 17 16; do
    if found=$(command -v "$tool-$version"); then
      ln -sf "$found" "$TOOLS/$tool"
      break
    fi
  done
done
export PATH="$TOOLS:$PATH"

# Netlify's image has no clang and the build has no root access: install
# clang and wasm-ld from conda-forge into the build directory.
if ! command -v clang >/dev/null 2>&1 || ! command -v wasm-ld >/dev/null 2>&1; then
  if [ "$(uname -m)" != "x86_64" ]; then
    echo "error: clang and wasm-ld are required on $(uname -m)" >&2
    exit 1
  fi
  curl -fsSL https://micro.mamba.pm/api/micromamba/linux-64/latest | tar -xj -C "$TOOLS" bin/micromamba
  MAMBA_ROOT_PREFIX="$PWD/build/mamba" "$TOOLS/bin/micromamba" create -y -q \
    -p "$PWD/build/llvm" --override-channels -c conda-forge clang=18 lld=18
  export PATH="$PWD/build/llvm/bin:$PATH"
fi

# Printed so a failing provider build shows what is available.
uname -m
ldd --version | head -n 1
clang --version || echo "clang: not found"
wasm-ld --version || echo "wasm-ld: not found"

curl -fsSL https://blood-lang.org/install.sh | sh -s -- --version "$BLOOD_VERSION"
export PATH="$HOME/.blood/bin:$PATH"

mkdir -p build dist
cd spike
blood pkg lock
blood build spike.main --target wasm32-unknown-unknown --emit cdylib --opt z -o ../build/spike.wasm
echo '<!doctype html><title>Blood Sanity Starter</title><a href="/spike">Spike</a>' > ../dist/index.html

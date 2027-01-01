#!/bin/sh
# Installs the pinned Blood compiler and builds the WebAssembly module.
set -eu

BLOOD_VERSION=0.0.30

# Printed so a failing provider build shows which tools are missing.
clang --version || echo "clang: not found"
wasm-ld --version || echo "wasm-ld: not found"

curl -fsSL https://blood-lang.org/install.sh | sh -s -- --version "$BLOOD_VERSION"
export PATH="$HOME/.blood/bin:$PATH"

mkdir -p build dist
cd spike
blood pkg lock
blood build spike.main --target wasm32-unknown-unknown --emit cdylib --opt z -o ../build/spike.wasm
echo '<!doctype html><title>Blood Sanity Starter</title><a href="/spike">Spike</a>' > ../dist/index.html

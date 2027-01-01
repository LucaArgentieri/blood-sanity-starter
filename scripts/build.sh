#!/bin/sh
# Builds web/ into build/site.wasm. Needs blood, clang and wasm-ld.
set -eu
cd "$(dirname "$0")/.."
mkdir -p build
cd web
blood pkg lock
blood build web.main --target wasm32-unknown-unknown --emit cdylib --opt z -o ../build/site.wasm

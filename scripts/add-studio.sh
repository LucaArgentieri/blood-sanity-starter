#!/bin/sh
# Copies sanity-starter into studio/ as a template: no history, no link to the original.
set -eu
cd "$(dirname "$0")/.."
[ ! -e studio ] || { echo "error: studio/ already exists" >&2; exit 1; }
git clone --depth 1 https://github.com/display-design-studio/sanity-starter.git studio
rm -rf studio/.git studio/.github
echo "Studio added. Next: cd studio && bun install && cp .env.example .env"

#!/usr/bin/env bash
# Builds the Rust feature (Salesforce link copier) to WebAssembly.
# The other features are plain JavaScript and need no build step.
# Afterwards, reload the extension on chrome://extensions.
set -euo pipefail
cd "$(dirname "$0")"

# Rust stores source file paths in the compiled file. Shorten the home folder to
# "~" so the committed build does not reveal the name of whoever built it.
export CARGO_ENCODED_RUSTFLAGS="--remap-path-prefix=$HOME=~"

out="$PWD/extension/features/sf-link-copier/pkg"
wasm-pack build crates/sf-link-copier --release --target web --no-typescript --no-pack --out-dir "$out"

# wasm-pack drops a catch-all .gitignore in the output folder; the built files
# are part of the extension, so keep them visible.
rm -f "$out/.gitignore"

if grep -rqaF "$HOME" "$out"; then
  echo "Error: the build still contains $HOME" >&2
  exit 1
fi

echo "Built: $(ls "$out" | tr '\n' ' ')"

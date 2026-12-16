#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$root"

cargo build \
    --locked \
    --release \
    --package hadeeth-engine \
    --target wasm32-unknown-unknown \
    --target-dir "$root/target"

wasm-bindgen \
    --target web \
    --out-dir frontend/src/lib/wasm \
    --out-name engine \
    target/wasm32-unknown-unknown/release/hadeeth_engine.wasm

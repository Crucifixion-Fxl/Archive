#!/usr/bin/env bash
# Prerequisites: git, curl, Python 3, ImageMagick, Rust 1.99.1 with the wasm32-
# unknown-unknown target, wasm-bindgen 0.2.129 and Binaryen 133 (wasm-opt).
set -eu -o pipefail

scripts=$(cd "$(dirname "$0")" && pwd)
out="$scripts/../dist/quiet"
revision=980dafa5964b445aec9c488d0e699a9bfab3f9bf
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
checkout="$work/quiet"
mkdir "$checkout" "$work/lucide"
git -C "$checkout" init -q
git -C "$checkout" fetch -q --depth 1 https://github.com/s1dashu/quiet-md.git "$revision"
git -C "$checkout" checkout -q --detach FETCH_HEAD
curl --fail --silent --show-error --location --retry 3 \
  https://registry.npmjs.org/lucide-static/-/lucide-static-1.84.0.tgz -o "$work/lucide.tgz"
python3 - "$work/lucide.tgz" <<'PY'
import base64, hashlib, pathlib, sys
expected = "nr7xSL04HGusrhcIsFeUrPN0uGQ0ZJFx3oTBZStMBSjszS0xOtI/sl1YrRH3iQ1MDPo+yrJZlAmk2u+4P3WvIQ=="
if base64.b64encode(hashlib.sha512(pathlib.Path(sys.argv[1]).read_bytes()).digest()).decode() != expected:
    raise SystemExit("Lucide package integrity check failed")
PY
tar -xf "$work/lucide.tgz" --strip-components 1 -C "$work/lucide"
python3 "$scripts/configure-quiet-assets.py" "$checkout" "$work/lucide"
cd "$checkout"
git apply "$scripts/quiet-browser.patch"
git apply "$scripts/quiet-archive.patch"
git apply "$scripts/quiet-folders.patch"
git apply "$scripts/quiet-reader-link.patch"
git apply "$scripts/quiet-theme-toggle.patch"
git apply "$scripts/quiet-archive-paging.patch"
wb=${WASM_BINDGEN:-wasm-bindgen}
test "$("$wb" --version)" = "wasm-bindgen 0.2.129"
# Rust panics and file!() retain source locations in a stripped web build.
# Use Cargo's unit-separated arguments so checkout paths may contain spaces.
cargo_root=$(cd "${CARGO_HOME:-$HOME/.cargo}" && pwd -P)
sysroot=$(rustc --print sysroot)
build_root=${CARGO_TARGET_DIR:-target}
mkdir -p "$build_root"
build_root=$(cd "$build_root" && pwd -P)
source_root=$(pwd -P)
export CARGO_TARGET_DIR="$build_root"
printf -v remap_flags '%s\x1f' \
  "--remap-path-prefix=$HOME=/build/home" \
  "--remap-path-prefix=$cargo_root=/build/cargo" \
  "--remap-path-prefix=$sysroot=/build/toolchain" \
  "--remap-path-prefix=$source_root=/build/quiet" \
  "--remap-path-prefix=$build_root=/build/target"
export CARGO_ENCODED_RUSTFLAGS=${remap_flags%$'\x1f'}
cargo build --locked --profile web --target wasm32-unknown-unknown --bin quiet_md
"$wb" --target web --no-typescript --out-dir "$work/web" "${CARGO_TARGET_DIR:-target}/wasm32-unknown-unknown/web/quiet_md.wasm"
wasm-opt -Oz --enable-bulk-memory --enable-nontrapping-float-to-int --enable-sign-ext \
  --enable-mutable-globals --enable-reference-types "$work/web/quiet_md_bg.wasm" -o "$work/web/optimized.wasm"
python3 - "$work/web" "$HOME" "$source_root" "$build_root" "$cargo_root" "$sysroot" <<'PYCODE'
from pathlib import Path
import os, sys
web = Path(sys.argv[1])
prefixes = {os.fsencode(p) + b"/" for p in sys.argv[2:]}
for artifact in (web / "quiet_md.js", web / "optimized.wasm"):
    data = artifact.read_bytes()
    if any(prefix in data for prefix in prefixes):
        raise SystemExit(f"Local build path in {artifact.name}")
PYCODE
mkdir -p "$out"
cp "$work/web/quiet_md.js" "$out/"
cp "$work/web/optimized.wasm" "$out/quiet_md_bg.wasm"
cp -R web/fonts "$out/"
python3 "$scripts/quiet-notices.py" "$checkout" "$out/licenses"

#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-only
set -euo pipefail
cd "$(dirname "$0")"
umask 077

# Use the most recent stable platform and Build Tools installed in the SDK.
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [[ ! -d "$sdk/platforms" || ! -d "$sdk/build-tools" ]]; then
    echo "Android SDK missing. Set ANDROID_HOME and see BUILD.md." >&2
    exit 1
fi
platform="$(find "$sdk/platforms" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' |
    sed -nE '/^android-[0-9]+$/p' | sort -V | tail -1)"
version="$(find "$sdk/build-tools" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' |
    sed -nE '/^[0-9]+\.[0-9]+\.[0-9]+$/p' | sort -V | tail -1)"
android="$sdk/platforms/$platform/android.jar"
tools="$sdk/build-tools/$version"
if [[ ! -f "$android" || ! -x "$tools/d8" || ! -x "$tools/apksigner" ]]; then
    echo "Missing android.jar, d8 or apksigner. See BUILD.md." >&2
    exit 1
fi
printf 'Android SDK: %s, Build Tools %s\n' "$platform" "$version"

work="$(mktemp -d)"
trap 'rm -rf -- "$work"' EXIT
mkdir -p "$work/classes" "$work/dex" build
javac -source 8 -target 8 -Xlint:-options -proc:none -g:source,lines -encoding UTF-8 \
    -bootclasspath "$android" -classpath "$android" -d "$work/classes" tools/*.java
mapfile -d '' -t classes < <(find "$work/classes" -name '*.class' -print0 | LC_ALL=C sort -z)
"$tools/d8" --release --min-api 25 --lib "$android" --output "$work/dex" "${classes[@]}"
test -s "$work/dex/classes.dex"
test ! -e "$work/dex/classes2.dex"
cp "$work/dex/classes.dex" build/classes.dex

key="${CADRE_SIGNING_KEY:-$HOME/.local/share/cadre-fire-tv/signing.pem}"
python3 tools/build_apk.py --dex build/classes.dex --assets assets --key "$key" --out build/Cadre-Libre.apk
"$tools/apksigner" verify --verbose --print-certs build/Cadre-Libre.apk

#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-only
set -euo pipefail
cd "$(dirname "$0")/.."
sdk="${ANDROID_HOME:?Android SDK required}"
tools="$(find "$sdk/build-tools" -mindepth 1 -maxdepth 1 -type d -name '[0-9]*.0.[0-9]' | sort -V | tail -1)"
platform="$(find "$sdk/platforms" -name android.jar | sort -V | tail -1)"
test -f "$platform" && test -x "$tools/d8" || exit 1
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir -p "$work"/{classes,dex,res/drawable-nodpi} build
python3 - "$work" <<'PY'
import sys
from pathlib import Path
sys.path.insert(0,'tools')
from build_apk import icon
for name in ['icon','banner']:
    (Path(sys.argv[1])/'res/drawable-nodpi'/(name+'.png')).write_bytes(icon(name=='banner'))
PY
javac --release 8 -encoding UTF-8 -cp "$platform" -d "$work/classes" tools/MainActivity.java
"$tools/d8" --min-api 25 --lib "$platform" --output "$work/dex" "$work"/classes/io/github/elmalandro/cadre/libre/v16/*.class
"$tools/aapt2" compile --dir "$work/res" -o "$work/resources.zip"
"$tools/aapt2" link -I "$platform" --manifest tools/AndroidManifest.xml -A assets -o "$work/base.apk" "$work/resources.zip"
(cd "$work/dex"; zip -q "$work/base.apk" classes.dex)
"$tools/zipalign" -f 4 "$work/base.apk" "$work/aligned.apk"
# Only for testing. CI must never have access to production signing credentials.
keytool -genkeypair -alias testing -keystore "$work/test.p12" -storepass testing123 -keyalg RSA -keysize 3072 -dname 'CN=Cadre Test' -validity 60
out=build/Cadre-Libre-test.apk
"$tools/apksigner" sign --ks "$work/test.p12" --ks-pass pass:testing123 --out "$out" "$work/aligned.apk"
"$tools/apksigner" verify --verbose "$out"
"$tools/aapt" dump badging "$out"
"$tools/dexdump" "$work/dex/classes.dex" >/dev/null

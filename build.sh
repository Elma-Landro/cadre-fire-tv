#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-only
set -eu
cd "$(dirname "$0")"
umask 077
mkdir -p build
key="${CADRE_SIGNING_KEY:-$HOME/.local/share/cadre-fire-tv/signing.pem}"
python3 tools/dex.py build/classes.dex
python3 tools/check_dex.py build/classes.dex assets
python3 tools/build_apk.py --dex build/classes.dex --assets assets --key "$key" --out build/Cadre-Libre.apk

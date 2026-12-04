#!/bin/bash
# Builds the single-file Attune page into the Android app:
#   web-src/  ->  app/src/main/assets/www/index.html
# Needs Node 18+ and Python 3. Everything is inlined; the page loads nothing
# from the internet. Run from anywhere:  bash web-src/build.sh
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$HERE"
OUT="$HERE/../app/src/main/assets/www/index.html"
TMP="$HERE/.build"
mkdir -p "$TMP"
rm -f "$TMP/app.css" "$TMP/app.js"

# Build tools, pinned, installed next to the source (git-ignored).
if [ ! -x node_modules/.bin/esbuild ] || [ ! -x node_modules/.bin/tailwindcss ]; then
  npm init -y >/dev/null 2>&1 || true
  npm i --no-save --silent esbuild@0.28.2 @tailwindcss/cli@4.3.3 tailwindcss@4.3.3
fi

# v6.15 Maps: the offline vector map (pinned). MapLibre and the Arabic-text plugin are copied next to the page
# (www/vendor/) and loaded only when Maps opens; pmtiles and the map style are bundled into the app.
if [ ! -f node_modules/maplibre-gl/dist/maplibre-gl.js ] || ! grep -q '"version": "5.24.0"' node_modules/maplibre-gl/package.json \
   || [ ! -d node_modules/pmtiles ] || [ ! -d node_modules/@protomaps/basemaps ] || [ ! -d node_modules/@mapbox/mapbox-gl-rtl-text ]; then
  npm i --no-save --silent esbuild@0.28.2 @tailwindcss/cli@4.3.3 tailwindcss@4.3.3 maplibre-gl@5.24.0 pmtiles@4.5.0 @protomaps/basemaps@5.7.2 @mapbox/mapbox-gl-rtl-text@0.3.0
fi
VENDOR="$HERE/../app/src/main/assets/www/vendor"
mkdir -p "$VENDOR"
cp node_modules/maplibre-gl/dist/maplibre-gl.js node_modules/maplibre-gl/dist/maplibre-gl.css node_modules/@mapbox/mapbox-gl-rtl-text/dist/mapbox-gl-rtl-text.js "$VENDOR/"
cp node_modules/maplibre-gl/LICENSE.txt "$VENDOR/maplibre-gl-LICENSE.txt"

# v6.27 "Do it for me": the kit the app's own browser injects into booking sites (AgentBrowser.kt reads www/agent-kit.js)
cp "$HERE/agent-kit.js" "$HERE/../app/src/main/assets/www/agent-kit.js"

# 1. CSS: Tailwind compiled from the classes the app actually uses.
node_modules/.bin/tailwindcss -i build/tw.css -o "$TMP/app.css" --minify >/dev/null 2>&1
test -s "$TMP/app.css" || { echo "CSS build failed"; exit 1; }

# 2. JS: the app, bundled.
# v10.2 (Ali: "really smooth" on phone and computer): the app is ES modules in www/app/ — entry.js + the pieces it shares, and each
# rarely used page in its own file (lazy.jsx), read only when that page opens or quietly after the first screen
APPDIR="$HERE/../app/src/main/assets/www/app"
rm -rf "$APPDIR"; mkdir -p "$APPDIR"
SPLIT="$APPDIR" node build/bundle.mjs - "$TMP/meta.json"
test -s "$APPDIR/entry.js" || { echo "JS build failed"; exit 1; }

# 2b. (v9.1: the Business website template is archived with Business — archive/business/build/, see archive/business/README.md)

# 2c. v8.9 (Ali picked A): every interface language except English and Egyptian Arabic is its own file (www/i18n/<id>.js);
#     shell.html loads only the chosen one before the app starts.
mkdir -p "$HERE/../app/src/main/assets/www/i18n"
node build/i18n-split.mjs "$HERE/../app/src/main/assets/www/i18n"   # v10.8: only the lines the shipped code can show

# 3. Assemble: CSS, React, Yusr (base64) and the app into the shell.
python3 - "$TMP" "$OUT" <<'PY'
import base64, pathlib, sys
tmp, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
here = pathlib.Path('.')
shell = (here/'build/shell.html').read_text(encoding='utf-8')
def put(marker, content):
    global shell
    assert shell.count(marker) == 1, marker + ' placeholder missing'
    i = shell.index(marker); shell = shell[:i] + content + shell[i+len(marker):]
put('<script>__TAILWIND__</script>', '<style>' + (tmp/'app.css').read_text(encoding='utf-8') + '</style>')
put('<script>__REACT__</script>', '<script>' + (here/'vendor/react.js').read_text(encoding='utf-8') + '</script>')
put('<script>__REACTDOM__</script>', '<script>' + (here/'vendor/react-dom.js').read_text(encoding='utf-8') + '</script>')
ys = (here/'yusr/index.new.html').read_text(encoding='utf-8')
assert ys.count('/*__V613__*/') == 1, 'Yusr v6.13 placeholder missing'
ys = ys.replace('/*__V613__*/', (here/'yusr/yusr-v613.js').read_text(encoding='utf-8'))   # Write it, Bills (v6.13)
b64 = base64.b64encode(ys.encode('utf-8')).decode('ascii')
put('<script>__APP__</script>', f'<script type="text/plain" id="yusr-src">{b64}</script>\n<script type="module" src="app/entry.js"></script>')
out.write_text(shell, encoding='utf-8')
print(f'{out}  {len(shell.encode())/1e6:.2f} MB')
# (v9.1: business-site.html is no longer built — Business is archived)
PY

# 4. The code sandbox's workers are separate files (a Worker needs a URL).
#    Python itself (www/py/) comes from fetch-pyodide.sh.
mkdir -p "$HERE/../app/src/main/assets/www/sandbox"
cp "$HERE"/sandbox/*.mjs "$HERE/../app/src/main/assets/www/sandbox/"
[ -f "$HERE/../app/src/main/assets/www/py/VERSION" ] || echo "note: no Python in www/py yet — run: bash web-src/fetch-pyodide.sh"

# 5. v10.9.19 (Ali: "option 2" — the tester app that loads the newest screens without a new APK): www/live.txt lists every file of
#    the page with its fingerprint (SHA-1), so the "live" tester build (LiveWeb.kt) downloads only what changed. Python (www/py/) is not
#    listed: it never changes between builds and is served by PyPack.
( cd "$HERE/../app/src/main/assets/www" && find . -type f ! -path "./py/*" ! -name live.txt | sed 's|^\./||' | LC_ALL=C sort | while read -r f; do printf '%s  %s\n' "$(sha1sum "$f" | cut -c1-40)" "$f"; done > live.txt )

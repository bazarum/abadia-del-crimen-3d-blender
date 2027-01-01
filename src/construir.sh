#!/bin/sh
# Empaqueta el editor en ../index.html. Necesita three@0.170 y esbuild@0.24 instalados en $1/node_modules.
set -e; cd "$(dirname "$0")"
NODE_PATH="$1/node_modules" "$1/node_modules/.bin/esbuild" editor.mjs --bundle --format=esm --minify --charset=utf8 --outfile="$1/editor.js" --log-level=warning
node -e 'const f=require("fs");const js=f.readFileSync(process.argv[1]+"/editor.js","utf8").replace(/<\/script/g,"<\\/script");f.writeFileSync("../index.html",f.readFileSync("index.html","utf8").replace("/*CODIGO*/",()=>js))' "$1"

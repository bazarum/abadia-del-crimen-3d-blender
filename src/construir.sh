#!/bin/sh
# Empaqueta el editor en ../editor.html, el paseo en ../recorrido.html y el visor de cubiertas en ../cubiertas.html. Necesita three@0.170 y esbuild@0.24 instalados en $1/node_modules.
set -e; cd "$(dirname "$0")"
empaqueta() {
  NODE_PATH="$1/node_modules" "$1/node_modules/.bin/esbuild" "$2.mjs" --bundle --loader:.glb=binary --format=esm --minify --charset=utf8 --outfile="$1/$2.js" --log-level=warning
  node -e 'const f=require("fs"),[,d,js,h]=process.argv;const c=f.readFileSync(d+"/"+js+".js","utf8").replace(/<\/script/g,"<\\/script");f.writeFileSync("../"+h,f.readFileSync(h,"utf8").replace("/*CODIGO*/",()=>c))' "$1" "$2" "$3"
}
empaqueta "$1" editor editor.html
empaqueta "$1" recorrido recorrido.html
empaqueta "$1" cubiertas-visor cubiertas.html

#!/bin/sh
# Empaqueta el editor en ../index.html y el paseo en ../recorrido.html. Necesita three@0.170 y esbuild@0.24 instalados en $1/node_modules.
set -e; cd "$(dirname "$0")"
empaqueta() {
  NODE_PATH="$1/node_modules" "$1/node_modules/.bin/esbuild" "$2.mjs" --bundle --format=esm --minify --charset=utf8 --outfile="$1/$2.js" --log-level=warning
  node -e 'const f=require("fs"),[,d,js,h]=process.argv;const c=f.readFileSync(d+"/"+js+".js","utf8").replace(/<\/script/g,"<\\/script");f.writeFileSync("../"+h,f.readFileSync(h,"utf8").replace("/*CODIGO*/",()=>c))' "$1" "$2" "$3"
}
empaqueta "$1" editor index.html
empaqueta "$1" recorrido recorrido.html

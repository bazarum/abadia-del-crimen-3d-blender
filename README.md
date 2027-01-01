# La abadía en 3D

Reconstrucción editable de *La abadía del crimen* entera: planta baja, scriptorium y biblioteca, unidas en un solo modelo por las mismas escaleras que en el juego. Son 93 pantallas: 78 levantadas con capturas y 15 deducidas.

- `index.html`: el editor. Se abre con doble clic, sin conexión. Guarda solo los cambios en el navegador.
- `abadia.glb`: el plano completo para Blender (Archivo > Importar > glTF 2.0). Cada pieza es un objeto con nombre, dentro de su estancia.
- `escena.json`: el plano original. El editor lo abre con «Abrir» y guarda los tuyos con «Guardar escena».
- `escena-13-estancias.json`: la versión anterior, solo con las 13 primeras estancias. También se abre con «Abrir».
- `escena-separada.json`: la primera versión, con las estancias sueltas. También se abre con «Abrir».
- `src/`: código del editor. `estancias.mjs` tiene las 13 estancias medidas a mano, `plantas.json` las demás (generadas a partir de las capturas) y `piezas.mjs` la geometría.
  Para regenerar `index.html`: `npm i three@0.170.0 esbuild@0.24.0` en una carpeta aparte y `sh src/construir.sh <carpeta>`.

Abajo se puede ocultar cada planta y «Separar plantas» las levanta para ver lo que hay debajo. Solo cambia la vista: las plantas siguen pegadas en la escena y en el GLB.

Al elegir una estancia, la cámara se pone como en el juego, se ocultan las plantas de encima y no se dibujan los muros altos vecinos que la taparían. En el plano entero solo se ve un grupo de monjes.

Atajos: M mover, R girar, E escalar, Cmd+D duplicar, Supr borrar, Cmd+Z deshacer, Esc soltar.

## De dónde sale cada cosa

- Posición, orientación y altura del suelo de cada pantalla: la rejilla original del juego, consultada en trabajos públicos de ingeniería inversa (antxiko/LaAbadiaDelCrimen-disassembly, VigasocoSDL y napo/abadia-atlas). No se ha copiado su código ni sus archivos.
- Muros, arcos, columnas, muebles, puertas y texturas: las capturas. En las 13 primeras estancias, medidos a mano; en las demás, ajustados con un programa que busca la altura de muro que mejor explica cada captura.
- Nombres: algunos son del juego (celda del abad, scriptorium, Finis Africae) y otros solo describen el sitio.

## Qué es supuesto

- Biblioteca: solo tres pantallas se ven iluminadas (64, 72 y 73). En las otras 13 el suelo y los escalones salen de la rejilla del juego, y los muros bajos del borde y el material son supuestos. Llevan «(deducida)» en el nombre.
- Claustro: las pantallas 35 y 36 no salen en las capturas. Están en «Cierre del claustro (deducido)».
- Alturas bajo el scriptorium: el juego dibuja arcos y muros más altos que el hueco real entre plantas. Aquí se han rebajado para que no atraviesen el suelo de arriba.
- No están todas las ventanas ni los objetos pequeños (jarras, candelabros sueltos).
- Lo que queda detrás de los muros o fuera de cuadro.

# The Abbey of Crime in 3D

An editable 3D reconstruction of the whole abbey from *La abadía del crimen*, the 1987 Spanish isometric game by Paco Menéndez and Juan Delcán. The ground floor, the scriptorium and the library are joined into a single model by the same staircases as in the game.

![The whole abbey, with the three floors joined](docs/images/overview.png)

The model covers 93 game screens: 78 rebuilt from screenshots and 15 deduced. It contains 2,808 editable pieces.

**[How it was made](docs/PROCESS.md)** explains the full process, step by step and with pictures.

**[Visit the website](https://bazarum.github.io/abadia-del-crimen-3d-blender/)** to walk through the abbey, lift its roofs or edit it, with nothing to install. The page is in Spanish.

## Quick start

**Edit it in the browser.** Download the repository and double-click `editor.html`. It works offline and saves your changes in the browser.

**Walk through it.** Double-click `recorrido.html` and press *Andar* to see the abbey through William's eyes.

**Use it in Blender.** Choose *File > Import > glTF 2.0* and open `abadia.glb`. Each piece is a named object inside its room. The file passes the Khronos glTF validator with no errors, but it has not been tested in Blender itself yet.

## What is in the repository

| File | Contents |
| --- | --- |
| `index.html` | The home page of the website |
| `editor.html` | The editor, in one self-contained file |
| `recorrido.html` | The first-person walk, also in one self-contained file |
| `abadia.glb` | The complete model, for Blender and other 3D tools |
| `cubiertas.html` | A viewer that puts the roofs on the abbey and lifts them off |
| `cubiertas/` | The roofs: one GLB for Blender and one STL per piece for printing |
| `escena.json` | The original scene, which the editor can open |
| `escena-13-estancias.json` | The previous version, with only the first 13 rooms |
| `escena-separada.json` | The first version, with those rooms not yet joined |
| `impresion/` | The printable abbey and roofs: one STL per piece, and a GLB of everything assembled |
| `src/` | Source code and data for the editor and the walk |
| `docs/` | The process document and its images |

## Using the editor

![The editor with a table selected in Severino's cell](docs/images/editor.jpg)

The interface is in Spanish. These are the main controls:

| Control | What it does |
| --- | --- |
| *Mover*, *Girar*, *Escalar* | Move, rotate or scale the selected piece |
| *Imán* | Snap to half a cell and 15° |
| *Añadir pieza* | Add a wall, floor, column, arch, railing, staircase, window, door, piece of furniture or monk |
| *Ver el plano entero* | Show the whole abbey |
| *Vista del juego* | Set the camera to the game's own view |
| *Captura encima* | Lay the original screenshot over the model to compare them |
| *Planta baja*, *Scriptorium*, *Biblioteca* | Show or hide each floor |
| *Separar plantas* | Lift the floors apart to see inside (view only, the model stays joined) |
| *Solo esta estancia* | Show only the selected room |
| *Abrir*, *Guardar escena*, *Exportar GLB* | Open a scene, save it, or export it for Blender |

| Key | Action |
| --- | --- |
| M / R / E | Move / rotate / scale |
| Cmd or Ctrl + D | Duplicate |
| Delete | Delete |
| Cmd or Ctrl + Z | Undo (add Shift to redo) |
| Esc | Deselect |

When you select a room, the editor hides the floors above it and any tall neighbouring walls that would block the view. The full view shows only one group of monks, so that they are not repeated in every room.

## The roofs

The game never shows the abbey's roofs, so these are invented: plain clay tiles, short eaves on stone corbels, narrow windows and a simple bell tower, in the style of a 14th-century abbey in northern Italy. They come as 11 separate pieces whose undersides follow the uneven wall tops.

**In Blender.** Import `abadia.glb` and then `cubiertas/cubiertas.glb`. They share the same coordinates, so the roofs land in place.

The STL files in `cubiertas/` fit the original model. To print the whole abbey, use the next section instead.

To generate them again, run `node src/cubiertas.mjs <folder>`, where the folder has `manifold-3d@3` in its `node_modules`.

## Printing the abbey

`impresion/` holds a sturdier version of the abbey, with roofs fitted to it. The original model does not change. The scale is 2 mm per cell, so the whole abbey is about 40 × 34 cm, and every piece fits a 220 mm bed.

- **Railings:** balusters grow from 0.4 to 1.2 mm, with fewer of them.
- **Columns:** shafts grow to 2.4 mm.
- **Windows, doors and friezes:** these become low relief. The painted textures are not printed, and the monks are left out.
- **Loose lintels:** a few that floated in the model now have jambs or a small pillar.

The files are numbered in assembly order. Files 01 to 04 are the ground floor, joined with the 3 mm pins in `00-clavijas.stl`. Then come the scriptorium, the library and the roofs. The clearance is 0.25 mm at the sides. The upper floors and the roofs need supports. Nothing has been printed yet, so start with the bell tower as a test.

To generate it again, run `node src/cubiertas.mjs <folder> --imprimir`.

## Walking through the abbey

`recorrido.html` offers six scenes, from the arrival at the gate to the library labyrinth by lamplight. Drag to look around. When there is a screenshot of the room, it appears in the corner for comparison.

The routes replay the steps and turns of `PartidaPerfecta` ("perfect game"), an automated playthrough from [VigasocoSDL-AI](https://github.com/LaAbadIAdelCrimen/VigasocoSDL-AI), using the game's movement rules on this model. Five scenes end on the exact cell recorded in the playthrough, and the second ends one cell away. The first scene needed four adjustments of one cell, because its rooms were measured by hand.

Some things change only in the walk: doors and monks on the route are removed, and openings are cut in the floors above the tower stairs.

## Building the editor and the walk

Install the two dependencies in a separate folder, then run the build script with that folder's path:

```bash
mkdir -p /tmp/abbey-build && npm install --prefix /tmp/abbey-build three@0.170.0 esbuild@0.24.0
```

```bash
sh src/construir.sh /tmp/abbey-build
```

In `src/`, `estancias.mjs` holds the 13 rooms measured by hand, `plantas.json` the rooms generated from the screenshots, `piezas.mjs` the geometry of each kind of piece, and `editor.mjs` the editor's interface. `recorrido.mjs` is the walk and `ruta.json` its routes.

## What is assumed

- **Library:** only three screens (64, 72 and 73) were seen fully lit. In the other 13, the floors and steps come from the game's height grid, while the low outer walls and the materials are assumed. Their names include *(deducida)*, "deduced".
- **Cloister:** screens 35 and 36 do not appear in the screenshots. They are in the room called *Cierre del claustro (deducido)*.
- **Heights under the scriptorium:** the game draws walls and arches taller than the real gap between floors. Here they are lowered so that they do not pierce the floor above.
- **Small details:** some windows and small objects, such as jars and loose candlesticks, are missing. Some automatically fitted walls are uneven.
- **Hidden parts:** anything behind a wall or outside the frame is a guess.

## Credits and rights

The game's height grid and screen layout were consulted through public reverse-engineering work: [antxiko/LaAbadiaDelCrimen-disassembly](https://github.com/antxiko/LaAbadiaDelCrimen-disassembly), [luzbel/VigasocoSDL](https://github.com/luzbel/VigasocoSDL) and [napo/abadia-atlas](https://github.com/napo/abadia-atlas) (AGPL-3.0). Their code and files are not included here, but the floor heights and room positions in this model derive from that information. The routes in `src/ruta.json` derive from the playthrough in [LaAbadIAdelCrimen/VigasocoSDL-AI](https://github.com/LaAbadIAdelCrimen/VigasocoSDL-AI), which does not state a licence.

This is an unofficial fan project. The screenshots and textures embedded in `editor.html`, `recorrido.html`, `src/recursos.json`, `abadia.glb` and `docs/images/` come from the game and belong to their respective owners. This repository does not have a licence yet.

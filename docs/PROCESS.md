# How the abbey was rebuilt in 3D

[Back to the README](../README.md)

The starting point was a set of flat screenshots. The result is a model you can walk through, take apart and edit. The work was done with Claude Code over several requests: first 13 loose rooms, then those rooms joined, and finally the whole game.

| Step | Input | Result |
| --- | --- | --- |
| [1. First rooms by hand](#1-first-rooms-by-hand) | 19 screenshots | 13 rooms |
| [2. Joining the rooms](#2-joining-the-rooms) | The game's map | One shared floor plan |
| [3. Sorting the screenshots](#3-sorting-the-screenshots) | 2,359 screenshots | One clean image for each of 78 screens |
| [4. Measuring the walls](#4-measuring-the-walls) | Images and height grid | Wall heights for each screen |
| [5. Merging each floor](#5-merging-each-floor) | 78 measured screens | Three floor plans |
| [6. Turning plans into pieces](#6-turning-plans-into-pieces) | Floor plans | 2,808 editable pieces |
| [7. Stacking the floors](#7-stacking-the-floors) | Three floors | One joined model |
| [8. Checking the result](#8-checking-the-result) | The finished model | Comparisons and a walk test |

## 1. First rooms by hand

The first 19 screenshots showed 13 different rooms at the start of the game. Their walls, arches, columns and railings were measured directly on the images.

The game uses an isometric view, so a point in the room and a pixel on the screen are related by a fixed formula. With `P` and `Q` as the two floor directions and `h` as the height:

```text
screen x = 128 + 8 × (P − Q)
screen y = offset + 4 × (P + Q) − 4 × h
```

Each room was built from a few kinds of adjustable piece, such as blocks, arches and staircases. That is why a wall can still be resized in the editor instead of being a frozen mesh. The textures are small tiles cut from the screenshots.

![The first rooms: original screenshot on the left of each pair, model on the right](images/handmade-rooms.png)

*Six of the first 13 rooms. In each pair, the screenshot is on the left and the model on the right.*

## 2. Joining the rooms

Screenshots alone do not say exactly how rooms connect, because the game turns the camera from one screen to the next. The missing information was in the game's own data, which has been documented by public reverse-engineering projects:

- where each 16 × 16 cell screen sits on the map;
- which of the four camera directions it uses;
- the floor height of every cell, used by the game to decide where characters can walk.

With that, each room was rotated and placed in a shared coordinate system. Duplicate walls at the joins were trimmed.

## 3. Sorting the screenshots

The full game came as 2,359 screenshots of an automated playthrough: the `PartidaPerfecta` ("perfect game") test from [VigasocoSDL-AI](https://github.com/LaAbadIAdelCrimen/VigasocoSDL-AI). They included repeated rooms, night scenes, characters in the way and transitions.

1. Each image was reduced to the game's native drawing area, 256 × 160 pixels.
2. Similar images were grouped. Where there were several shots of a room, combining them removed or faded many of the moving characters.
3. Day and night versions of the same room were matched.
4. Each group was identified by its appearance and by its neighbours: consecutive rooms in the playthrough must also be neighbours on the map.

![Groups of screenshots, by day and by night](images/captures-grouped.png)

*Some of the groups. `n` is the number of screenshots in the group and `f` the first one.*

This produced a usable image for 78 of the 93 screens. Most of the library was the exception: it is dark, and the lamp lights only a small circle around the characters.

![Fragments of the library lit by the lamp](images/library-lamp-fragments.png)

*Fragments of the library, brightened. There was not enough here to measure whole rooms, so 13 library screens had to be deduced.*

## 4. Measuring the walls

The game's grid gives the height of the floor, but it only marks walls as places you cannot walk. Their real height had to come from the images.

A small program did this by trial and comparison:

1. It starts with the known floor and a guess for each wall.
2. It works out what every pixel should show: floor, wall top, left face or right face.
3. It compares that with the screenshot, where those surfaces have different colours.
4. It tries other heights, first for whole runs of wall and then for blocks of 2 × 2 cells. It keeps a change only if the match improves, with a small penalty for uneven walls.

![Screenshots beside the fitted geometry](images/wall-fit.png)

*Screenshot on the left, fitted geometry on the right. Cream is floor, orange and grey are the two wall faces, and brown is wall tops.*

### The 16-pixel offset

The first results were consistently wrong in the same direction. Testing several vertical offsets on eight rooms showed why: the game draws its graphics 16 pixels lower than the grid suggests.

| Vertical offset (pixels) | Average error, eight rooms |
| ---: | ---: |
| 0 | 0.380 |
| 4 | 0.341 |
| 8 | 0.305 |
| 12 | 0.275 |
| 14 | 0.266 |
| **16** | **0.244** |
| 20 | 0.290 |

*The error is the average penalty per pixel, so lower is better.*

All the screens were measured again with that correction. Another adjustment made it more expensive to leave a wall out, because the first version left black holes where there should have been back walls.

## 5. Merging each floor

A wall often appears on more than one screen, seen from different sides. The measurements were merged into one map per floor, giving more weight to the screen that showed each wall best.

![Height map of the ground floor](images/height-map-ground-floor.png)

*An intermediate map of the ground floor. Floors are grey, cream and brown; walls go from blue (low) to red (high). The cloister is on the right, the church in the centre and the arcaded courtyard on the left.*

Floor materials were chosen by comparing each area with the texture tiles. Small isolated patches were then absorbed by their surroundings, since they were usually shadows or objects.

## 6. Turning plans into pieces

A map of thousands of cells would be impossible to edit, so neighbouring cells with the same height and material were combined into larger blocks. Other elements became their own kind of piece:

- **Stairs:** cells whose height rises one step at a time.
- **Railings, lintels and windows:** detected from their pattern on the wall faces. Windows with no wall behind them were discarded.
- **Arches, doors and furniture:** placed after reviewing the images.

| Piece | Count |
| --- | ---: |
| Blocks (walls and floors) | 2,245 |
| Staircases | 162 |
| Railings | 127 |
| Windows | 123 |
| Columns | 41 |
| Monks | 35 |
| Furniture | 34 |
| Arches | 28 |
| Pyramid tops | 7 |
| Doors | 6 |
| **Total** | **2,808** |

## 7. Stacking the floors

The game treats the three floors as separate maps. In the model they are stacked 11 height units apart, which makes the staircases meet: each connection between floors is a single step of one unit.

![The three floors on their own](images/three-floors.png)

![The three floors lifted apart in the editor](images/floors-separated.png)

*The same model with the editor's "Separar plantas" control, which lifts the floors apart only on screen.*

Stacking exposed a contradiction in the original. The refectory arches are drawn about 20 units tall, but there are only 11 between floors. In the game you never see both at once. In the model, the arches were lowered to fit under the scriptorium.

## 8. Checking the result

**Against the screenshots.** The editor can place the camera exactly where the game does, so each room was compared with its screenshot.

![Final comparison of six rooms](images/capture-vs-model.png)

*Screenshot on the left, final model on the right. The last pair is a poor result: the program invented a tall pillar on the terrace.*

**On foot.** A simulated character walked through the model from the gate in the outer wall:

| Check | Result |
| --- | ---: |
| Screens reached | 93 of 93 |
| Floor cells checked | 20,750 |
| Cells at a different height from the game's grid | 667 (3.2%) |
| Blocked cells | 46 |

Many of the height differences are under furniture.

**As files.** The GLB has 106,064 triangles and passes the Khronos validator with no errors or warnings. Adding, editing, undoing, hiding floors and exporting were tested in the editor. Importing into Blender has not been tested.

## What could be improved

- Capture the 13 dark library screens and cloister screens 35 and 36.
- Correct the badly fitted walls, such as the terrace pillar.
- Add the missing windows and small objects.
- Test the model in Blender.

The scripts for steps 3 to 6 were temporary and are not included in this repository. Their result is stored in `src/plantas.json`, so the editor can be rebuilt, but the measurements cannot be repeated with what is here.

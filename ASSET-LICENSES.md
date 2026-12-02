# Embedded asset sources

The 08 encounter and creature refinement embeds the following Poly Haven texture sets, each with a
1024 × 1024 albedo, OpenGL normal and roughness image. Source images are retained
in `assets/`; JPEG delivery copies are in `assets/packed/` and embedded as data
URIs by `build.cjs`. The HTML has no runtime network dependency on Poly Haven.

| Use | Source |
| --- | --- |
| Ashlar stone walls | [Medieval Blocks 03](https://polyhaven.com/a/medieval_blocks_03) |
| Rubble plinths and small masonry | [Medieval Blocks 02](https://polyhaven.com/a/medieval_blocks_02) |
| Cobbled streets | [Cobblestone Floor 03](https://polyhaven.com/a/cobblestone_floor_03) |
| Plaster weathering layer | [Damaged Plaster](https://polyhaven.com/a/damaged_plaster) |
| Terracotta roofs | [Roof Tiles](https://polyhaven.com/a/roof_tiles) |

License: **CC0 1.0**. Poly Haven permits use, redistribution, modification and
commercial use of its assets: <https://polyhaven.com/license>.
Legal text: <https://creativecommons.org/publicdomain/zero/1.0/legalcode>.

The game, level, hero weapon, gloves and guard geometry, procedural material
layers and synthesized sounds are authored in this project. The bundled
Three.js r180 engine uses the MIT license included in `THREE-LICENSE.txt` and
inside the HTML. The unused `castle_brick_02_white` files remain as CC0 source
experiments and are not included in the playable HTML.

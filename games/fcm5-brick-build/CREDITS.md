# Credits

## Software

- **three.js** 0.186.1 (MIT): https://threejs.org
- **Built with** Vite, Vitest, Playwright, TypeScript and ESLint; **sharp** 0.35.5 (Apache-2.0, development only) prepares the scene images and plastic textures.
- **Intel Open Image Denoise** 2.5.1 (Apache-2.0, development only): the prebuilt `oidnDenoise`, fetched into `.cache/oidn/` and SHA-256-checked by `tools/stills/oidn.ts`, denoises the LinkedIn stills when asked to. https://www.openimagedenoise.org
- **Part models** are made with Blender's Python module (bpy) 5.3.0; stud letters are extracted with fontTools 4.68.0.

## Part shapes

<!-- ldraw:start (generated, do not edit by hand) -->
Part shapes are adapted (flattened, studs replaced, edges bevelled) from these files of the
[LDraw Parts Library](https://library.ldraw.org), each under the licence shown:
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) or, where named,
[CC BY 2.0 / CCAL version 2.0](https://creativecommons.org/licenses/by/2.0/).
LDraw and the authors do not endorse this project.

| File | Title | Author | Licence |
| --- | --- | --- | --- |
| official/p/1-16chrd.dat | Chord 0.0625 | Philippe Hurbain \[Philo\] | CC BY 4.0 |
| official/p/1-16cyli.dat | Cylinder 0.0625 | Marc Klein \[marckl\] | CC BY 4.0 |
| official/p/1-16edge.dat | Circle 0.0625 | Marc Klein \[marckl\] | CC BY 4.0 |
| official/p/1-4chrd.dat | Chord 0.25 | Max Martin Richter \[MMR1988\] | CC BY 4.0 |
| official/p/1-4con1.dat | Cone  1 x 0.25 | Willy Tschager \[Holly-Wood\] | CC BY 4.0 |
| official/p/1-4cylc.dat | Cylinder Closed 0.25 | Mark Kennedy \[mkennedy\] | CC BY 4.0 |
| official/p/1-4cyli.dat | Cylinder 0.25 | James Jessiman | CC BY 4.0 |
| official/p/1-4cylo.dat | Cylinder Open 0.25 | Max Martin Richter \[MMR1988\] | CC BY 4.0 |
| official/p/1-4cyls.dat | Cylinder Sloped 0.25 | James Jessiman | CC BY 4.0 |
| official/p/1-4cyls2.dat | Cylinder Sloped 0.25 Convex | Chris Dee \[cwdee\] | CC BY 4.0 |
| official/p/1-4edge.dat | Circle 0.25 | James Jessiman | CC BY 4.0 |
| official/p/1-4ndis.dat | Disc Negative 0.25 | James Jessiman | CC BY 4.0 |
| official/p/2-4chrd.dat | Chord 0.5 | Philippe Hurbain \[Philo\] | CC BY 4.0 |
| official/p/2-4cyli.dat | Cylinder 0.5 | James Jessiman | CC BY 4.0 |
| official/p/2-4cylo.dat | Cylinder Open 0.5 | Max Martin Richter \[MMR1988\] | CC BY 4.0 |
| official/p/2-4edge.dat | Circle 0.5 | James Jessiman | CC BY 4.0 |
| official/p/2-4ndis.dat | Disc Negative 0.5 | James Jessiman | CC BY 4.0 |
| official/p/2-4ring3.dat | Ring  3 x 0.5 | James Jessiman | CC BY 4.0 |
| official/p/2-4stud4.dat | Stud Tube Open 0.5 | Willy Tschager \[Holly-Wood\] | CC BY 4.0 |
| official/p/3-16chrd.dat | Chord 0.1875 | Niels Karsdorp \[nielsk\] | CC BY 4.0 |
| official/p/3-16cyli.dat | Cylinder 0.1875 | Mark Kennedy \[mkennedy\] | CC BY 4.0 |
| official/p/3-16cylo.dat | Cylinder Open 0.1875 | J.C. Tchang \[tchang\] | CC BY 4.0 |
| official/p/3-16edge.dat | Circle 0.1875 | Donald Sutter \[technog\] | CC BY 4.0 |
| official/p/3-16ring3.dat | Ring  3 x 0.1875 | Philippe Hurbain \[Philo\] | CC BY 4.0 |
| official/p/3-16tndis.dat | Disc Negative Truncated 0.1875 | Massimo Maso \[Sirio\] | CC BY 4.0 |
| official/p/4-4cyli.dat | Cylinder 1.0 | James Jessiman | CC BY 4.0 |
| official/p/4-4cyls.dat | Cylinder Sloped 1.0 | Donald Sutter \[technog\] | CC BY 4.0 |
| official/p/4-4disc.dat | Disc 1.0 | James Jessiman | CC BY 4.0 |
| official/p/4-4edge.dat | Circle 1.0 | James Jessiman | CC BY 4.0 |
| official/p/4-4ring3.dat | Ring  3 x 1.0 | James Jessiman | CC BY 4.0 |
| official/p/48/1-4chrd.dat | Hi-Res Chord 0.25 | Willy Tschager \[Holly-Wood\] | CC BY 4.0 |
| official/p/48/1-4cyli.dat | Hi-Res Cylinder 0.25 | Magnus Forsberg \[MagFors\] | CC BY 4.0 |
| official/p/48/1-4disc.dat | Hi-Res Disc 0.25 | Willy Tschager \[Holly-Wood\] | CC BY 4.0 |
| official/p/48/1-4edge.dat | Hi-Res Circle 0.25 | Magnus Forsberg \[MagFors\] | CC BY 4.0 |
| official/p/48/2-4cyli.dat | Hi-Res Cylinder 0.5 | Willy Tschager \[Holly-Wood\] | CC BY 4.0 |
| official/p/48/2-4disc.dat | Hi-Res Disc 0.5 | Willy Tschager \[Holly-Wood\] | CC BY 4.0 |
| official/p/48/2-4edge.dat | Hi-Res Circle 0.5 | Paul Easter \[pneaster\] | CC BY 4.0 |
| official/p/48/4-4cyli.dat | Hi-Res Cylinder 1.0 | Paul Easter \[pneaster\] | CC BY 4.0 |
| official/p/48/4-4disc.dat | Hi-Res Disc 1.0 | Willy Tschager \[Holly-Wood\] | CC BY 4.0 |
| official/p/48/4-4edge.dat | Hi-Res Circle 1.0 | Paul Easter \[pneaster\] | CC BY 4.0 |
| official/p/48/4-4ndis.dat | Hi-Res Disc Negative 1.0 | Franklin W. Cain \[fwcain\] | CC BY 4.0 |
| official/p/48/4-4ring2.dat | Hi-Res Ring  2 x 1.0 | Willy Tschager \[Holly-Wood\] | CC BY 4.0 |
| official/p/48/4-4ring3.dat | Hi-Res Ring  3 x 1.0 | Mark Kennedy \[mkennedy\] | CC BY 4.0 |
| official/p/48/4-4ring4.dat | Hi-Res Ring  4 x 1.0 | Mark Kennedy \[mkennedy\] | CC BY 4.0 |
| official/p/48/4-4ring7.dat | Hi-Res Ring  7 x 1.0 | Mark Kennedy \[mkennedy\] | CC BY 4.0 |
| official/p/box2-11.dat | Box with 2 Faces without 11 Edges | Steffen \[Steffen\] | CC BY 4.0 |
| official/p/box2-5.dat | Box with 2 Faces without 5 Edges | Steffen \[Steffen\] | CC BY 4.0 |
| official/p/box2-7.dat | Box with  2 Faces without  7 Edges | Willy Tschager \[Holly-Wood\] | CC BY 4.0 |
| official/p/box3u4a.dat | Box with 3 Faces without 4 Adjacent Edges | Niels Karsdorp \[nielsk\] | CC BY 4.0 |
| official/p/box3u6.dat | Box with  3 Faces without  6 Edges | Willy Tschager \[Holly-Wood\] | CC BY 4.0 |
| official/p/box4-1.dat | Box with 4 Faces without 1 Edge | Tore Eriksson \[Tore\_Eriksson\] | CC BY 4.0 |
| official/p/box4-2p.dat | Box with  4 Faces without  2 Parallel Edges | Willy Tschager \[Holly-Wood\] | CC BY 4.0 |
| official/p/box4-4a.dat | Box with  4 Faces without  4 Adjacent Edges | Willy Tschager \[Holly-Wood\] | CC BY 4.0 |
| official/p/box4.dat | Box with 4 Faces (2 Parallel Pairs) and All Edges | James Jessiman | CC BY 4.0 |
| official/p/box4o8a.dat | Box with 4 Faces (2 Parallel Pairs) without Top and Bottom Edges | Steffen \[Steffen\] | CC BY 4.0 |
| official/p/box4t.dat | Box with 4 Adjacent Faces and All Edges | Tore Eriksson \[Tore\_Eriksson\] | CC BY 4.0 |
| official/p/box5-1.dat | Box with 5 Faces without 1 Edge | J.C. Tchang \[tchang\] | CC BY 4.0 |
| official/p/box5-4a.dat | Box with  5 Faces without  4 Adjacent Edges | Willy Tschager \[Holly-Wood\] | CC BY 4.0 |
| official/p/box5.dat | Box with 5 Faces and All Edges | James Jessiman | CC BY 4.0 |
| official/p/empty.dat | Empty | Steffen \[Steffen\] | CC BY 4.0 |
| official/p/rect.dat | Rectangle | James Jessiman | CC BY 4.0 |
| official/p/rect1.dat | Rectangle with 1 Edge | Chris Dee \[cwdee\] | CC BY 4.0 |
| official/p/rect2a.dat | Rectangle with 2 Adjacent Edges | Chris Dee \[cwdee\] | CC BY 4.0 |
| official/p/rect2p.dat | Rectangle with 2 Parallel Edges | Donald Sutter \[technog\] | CC BY 4.0 |
| official/p/rect3.dat | Rectangle with 3 Edges | Mark Kennedy \[mkennedy\] | CC BY 4.0 |
| official/p/recte3.dat | Rectangle Empty with 3 Edges | Steffen \[Steffen\] | CC BY 4.0 |
| official/p/recte4.dat | Rectangle Empty with 4 Edges | Steffen \[Steffen\] | CC BY 4.0 |
| official/p/stud2s2e.dat | Open Stud Extension with 0.5 LDU Inner Stopper Ring | Owen Burgoyne \[C3POwen\] | CC BY 4.0 |
| official/p/stud3.dat | Stud Tube Solid | James Jessiman | CC BY 4.0 |
| official/p/stud3a.dat | Stud Tube Solid without Base Edges | James Jessiman | CC BY 4.0 |
| official/p/stud4.dat | Stud Tube Open | James Jessiman | CC BY 4.0 |
| official/p/stug-1x2.dat | Stud Group  1 x  2 | Steffen \[Steffen\] | CC BY 4.0 |
| official/p/stug-1x4.dat | Stud Group  1 x  4 | Steffen \[Steffen\] | CC BY 4.0 |
| official/p/stug-1x6.dat | Stud Group  1 x  6 | Steffen \[Steffen\] | CC BY 4.0 |
| official/p/stug-1x8.dat | Stud Group  1 x  8 | Steffen \[Steffen\] | CC BY 4.0 |
| official/p/stug-2x1.dat | Stud Group  2 x  1 | Magnus Forsberg \[MagFors\] | CC BY 4.0 |
| official/p/stug-2x2.dat | Stud Group  2 x  2 | Steffen \[Steffen\] | CC BY 4.0 |
| official/p/stug2-1x2.dat | Stud Open Group  1 x  2 | Steffen \[Steffen\] | CC BY 4.0 |
| official/p/stug3-1x3.dat | Stud Tube Solid Group  1 x  3 | Steffen \[Steffen\] | CC BY 4.0 |
| official/p/stug3-1x5.dat | Stud Tube Solid Group  1 x  5 | Steffen \[Steffen\] | CC BY 4.0 |
| official/p/stug3-1x7.dat | Stud Tube Solid Group  1 x  7 | Steffen \[Steffen\] | CC BY 4.0 |
| official/p/stug4-1x2.dat | Stud Tube Open Group  1 x  2 | Steffen \[Steffen\] | CC BY 4.0 |
| official/parts/11203.dat | Tile  2 x  2 Inverted | Rolf Osterthun \[Rolf\] | CC BY 4.0 |
| official/parts/11211.dat | Brick  1 x  2 with Two Studs on One Side | Magnus Forsberg \[MagFors\] | CC BY 4.0 |
| official/parts/15573.dat | Plate  1 x  2 with Groove with 1 Centre Stud, without Understud | Magnus Forsberg \[MagFors\] | CC BY 4.0 |
| official/parts/2412b.dat | Tile  1 x  2 Grille with Groove | Guy Vivan \[guyvivan\] | CC BY 2.0 and CC BY 4.0 |
| official/parts/24299.dat | Wing  2 x  2 Left | Magnus Forsberg \[MagFors\] | CC BY 4.0 |
| official/parts/24307.dat | Wing  2 x  2 Right | Magnus Forsberg \[MagFors\] | CC BY 4.0 |
| official/parts/2431.dat | Tile  1 x  4 with Groove | Santeri Piippo \[arezey\] | CC BY 4.0 |
| official/parts/25269.dat | Tile  1 x  1 Corner Round | Magnus Forsberg \[MagFors\] | CC BY 4.0 |
| official/parts/26603.dat | Tile  2 x  3 | Philippe Hurbain \[Philo\] | CC BY 4.0 |
| official/parts/3021.dat | Plate  2 x  3 | James Jessiman | CC BY 4.0 |
| official/parts/3022.dat | Plate  2 x  2 | James Jessiman | CC BY 4.0 |
| official/parts/3023b.dat | Plate  1 x  2 | James Jessiman | CC BY 4.0 |
| official/parts/3024.dat | Plate  1 x  1 | James Jessiman | CC BY 4.0 |
| official/parts/3028.dat | Plate  6 x 12 | James Jessiman | CC BY 4.0 |
| official/parts/3068b.dat | Tile  2 x  2 with Groove | Takeshi Takahashi \[RainbowDolphin\] | CC BY 4.0 |
| official/parts/3069b.dat | Tile  1 x  2 with Groove | Santeri Piippo \[arezey\] | CC BY 4.0 |
| official/parts/3070b.dat | Tile  1 x  1 with Groove | Chris Dee \[cwdee\] | CC BY 4.0 |
| official/parts/32028.dat | Plate  1 x  2 with Door Rail | Remco Braak \[remco1974\] | CC BY 2.0 and CC BY 4.0 |
| official/parts/3460.dat | Plate  1 x  8 | James Jessiman | CC BY 4.0 |
| official/parts/3666.dat | Plate  1 x  6 | James Jessiman | CC BY 4.0 |
| official/parts/3710.dat | Plate  1 x  4 | James Jessiman | CC BY 4.0 |
| official/parts/51739.dat | Wing  2 x  4 | Chris Dee \[cwdee\] | CC BY 4.0 |
| official/parts/5404.dat | Slope Brick 18  2 x  1 x  0.667 | Gerald Lasser \[GeraldLasser\] | CC BY 4.0 |
| official/parts/5841.dat | Brick  2 x  1 x  1 with Curved Top | Jeff Jones \[notmaster\] | CC BY 4.0 |
| official/parts/63864.dat | Tile  1 x  3 | Tim Gould \[timgould\] | CC BY 4.0 |
| official/parts/65429.dat | Wing  2 x  4 Left with Truncated Tip | Gerald Lasser \[GeraldLasser\] | CC BY 4.0 |
| official/parts/6636.dat | Tile  1 x  6 | James Jessiman | CC BY 4.0 |
| official/parts/79389.dat | Bracket  1 x  1 -  2 x  1 Down | Gerald Lasser \[GeraldLasser\] | CC BY 4.0 |
| official/parts/85861.dat | Plate  1 x  1 Round with Open Stud | Magnus Forsberg \[MagFors\] | CC BY 4.0 |
| official/parts/87580.dat | Plate  2 x  2 with Groove with 1 Centre Stud | Joerg Sommerer \[Brickaneer\] | CC BY 2.0 and CC BY 4.0 |
| official/parts/96910.dat | Tile  1 x  2 Chamfered with  2 Top Indentations | Willy Tschager \[Holly-Wood\] | CC BY 4.0 |
| official/parts/99780.dat | Bracket  1 x  2 -  1 x  2 Up | Magnus Forsberg \[MagFors\] | CC BY 4.0 |
| official/parts/s/11203s01.dat | \~Tile  2 x  2 Inverted without Face | Rolf Osterthun \[Rolf\] | CC BY 4.0 |
| official/parts/s/24299s01.dat | \~Wing  2 x  2 Left without Studs and Top Surface | Magnus Forsberg \[MagFors\] | CC BY 4.0 |
| official/parts/s/2431s01.dat | \~Tile  1 x  4 with Groove without Top Face | Santeri Piippo \[arezey\] | CC BY 4.0 |
| official/parts/s/25269s01.dat | \~Tile  1 x  1 Corner Round without Top Surface | Magnus Forsberg \[MagFors\] | CC BY 4.0 |
| official/parts/s/26603s01.dat | \~Tile  2 x  3 without Top | Philippe Hurbain \[Philo\] | CC BY 4.0 |
| official/parts/s/3023bs01.dat | \~Plate  1 x  2 without Front Face | Massimo Maso \[Sirio\] | CC BY 4.0 |
| official/parts/s/3024s01.dat | \~Plate  1 x  1 without Front Face | Tore Eriksson \[Tore\_Eriksson\] | CC BY 4.0 |
| official/parts/s/3068bs01.dat | \~Tile  2 x  2 with Groove without Face | Willy Tschager \[Holly-Wood\] | CC BY 4.0 |
| official/parts/s/3069bs01.dat | \~Tile  1 x  2 with Groove without Top Face | Santeri Piippo \[arezey\] | CC BY 4.0 |
| official/parts/s/3070bs01.dat | \~Tile  1 x  1 with Groove without Top Face | Chris Dee \[cwdee\] | CC BY 4.0 |
| official/parts/s/3460s01.dat | \~Plate  1 x  8 without Front Face | Massimo Maso \[Sirio\] | CC BY 4.0 |
| official/parts/s/3666s01.dat | \~Plate  1 x  6 without Front Face | Massimo Maso \[Sirio\] | CC BY 4.0 |
| official/parts/s/3710s01.dat | \~Plate  1 x  4 without Front Face | Massimo Maso \[Sirio\] | CC BY 4.0 |
| official/parts/s/51739s01.dat | \~Wing  2 x  4 - Half Bottom Section | Magnus Forsberg \[MagFors\] | CC BY 4.0 |
| official/parts/s/5404s01.dat | \~Slope Brick 18  2 x  1 x  0.667 without Top Surfaces | Gerald Lasser \[GeraldLasser\] | CC BY 4.0 |
| official/parts/s/63864s01.dat | \~Tile  1 x  3 without Top Face | Ulrich Röder \[UR\] | CC BY 4.0 |
| official/parts/s/65429s01.dat | \~Wing  2 x  4 Left with Truncated Tip Without Studs | Gerald Lasser \[GeraldLasser\] | CC BY 4.0 |
| official/parts/s/6636s01.dat | \~Tile  1 x  6 without Top Face | Takeshi Takahashi \[RainbowDolphin\] | CC BY 4.0 |
<!-- ldraw:end -->

## Scenes

Cropped, graded, blurred and resized by `tools/scenes.ts`. All are [CC0](https://polyhaven.com/license) from Poly Haven.

- **Christmas Photo Studio 01** by Sergej Majboroda (fireplace photo and light): https://polyhaven.com/a/christmas_photo_studio_01
- **Blaubeuren Church Square** by Andreas Mischok (street photo and light): https://polyhaven.com/a/blaubeuren_church_square
- Studio scene lighting inspired by a render by von_erics on Flickr. Nothing from it is included; the scene is generated in code.

The LinkedIn stills (`tools/stills/`, development only, never part of the game) use higher-resolution files of the same
Poly Haven assets, [CC0](https://polyhaven.com/license), fetched into `.cache/stills/` and MD5-checked by `tools/stills/assets.ts`:

- **Christmas Photo Studio 01** by Sergej Majboroda, the 4K HDR (`christmas_photo_studio_01_4k.hdr`, the stills' light) and the full-size tonemapped JPG (8192 x 4096, re-cut and graded as the fireplace still's backdrop): https://polyhaven.com/a/christmas_photo_studio_01
- **Blaubeuren Church Square** by Andreas Mischok, the 4K HDR (`blaubeuren_church_square_4k.hdr`, the street still's light) and the full-size tonemapped JPG (re-cut and graded as the street still's backdrop): https://polyhaven.com/a/blaubeuren_church_square

The street still's snow uses the game's own **Snow 02** normal map (below); the studio still is generated in code, as the game's studio is.

## Textures

Resized by `tools/scenes.ts`. All are [CC0](https://polyhaven.com/license) from Poly Haven.

- **Wood Table Worn** by Dimitrios Savva (photography) and Rico Cilliers (processing), for the table: https://polyhaven.com/a/wood_table_worn
- **Snow 02** by Rob Tuytel, for the ledge's surface detail: https://polyhaven.com/a/snow_02

Plastic surface detail, combined by `tools/textures.ts`. All are [CC0](https://docs.ambientcg.com/license/) from ambientCG.

- **Scratches 003**, for hairline scratches: https://ambientcg.com/a/Scratches003
- **Fingerprints 001**, for fine smudges on each brick, and the finger smudges, drags and film that run across the bricks: https://ambientcg.com/a/Fingerprints001
- **Smear 002**, for faint, broader smudges: https://ambientcg.com/a/Smear002
- **Plastic 010**, for mould grain and waves: https://ambientcg.com/a/Plastic010

The ridged thumbprints are generated by `tools/textures-marks.ts`, without a source.

## Sound

- **Sound: made in the browser for this game.** Every sound is self-made and synthesised with the Web Audio API as the
  page runs; no samples, no recordings, nothing to license.
  - The brick click and the clunk of a group attaching: `src/audio/click.ts` (filtered noise and a short resonant body).
  - The foil tearing as a door opens: `src/audio/foil.ts` (short band-passed noise grains over a fixed band of noise).
  - The completion chime after the day's last piece: `src/audio/chime.ts` (a soft bell of two or three sine partials).
  - The fire's crackle (fireplace) and the wind (street): `src/audio/ambience.ts` (low-passed noise with band-passed
    noise pops, and band-passed noise on slow seeded sweeps).

## Fonts

- **IBM Plex Sans Bold** 3.005, © 2018 IBM Corp. ([SIL Open Font License 1.1](https://openfontlicense.org)):
  the letter outlines on the studs are adapted from it. https://github.com/IBM/plex
- **IBM Plex Sans** Regular and SemiBold, © 2019 IBM Corp. (SIL Open Font License 1.1), via **@fontsource/ibm-plex-sans** 5.3.0:
  the page's text. https://github.com/IBM/plex
- **IBM Plex Sans** Italic and SemiBold Italic, © 2019 IBM Corp. (SIL Open Font License 1.1), via **@fontsource/ibm-plex-sans**
  5.3.0: door 6's label on the model, typeset in the browser from the booklet's wording.
- **IBM Plex Sans** Light, © 2019 IBM Corp. (SIL Open Font License 1.1), via **@fontsource/ibm-plex-sans** 5.3.0 (its
  WOFF file, read as outlines by `tools/stills/plex.ts`): the captions on the LinkedIn stills.

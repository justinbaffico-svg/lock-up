# LOCK UP: the look (this now outranks everything else about graphics)

The owner of the game has said it plainly: **graphics are key on this one. Eerie scenery, excellent graphics. The ambience and the style of the lighting and the darkness are what make it scary.**

The target is `assets/title.webp`. The game must look like that picture, all the time: a room that is mostly darkness, materials you can feel, wet glass, one sodium street lamp in the rain, small warm glints on brass and enamel, and a figure you find a second too late. Judge every screenshot against it side by side.

## Rules of darkness
- Black is the main colour. At any moment 60 to 75 percent of the frame is nearly black, but never flat: a faint cold shape is always there if you look.
- Light always comes from somewhere you can name: the torch, the fridge gap, the street lamp through rain and curtains, a crack under the cellar door, the alarm panel's one green dot, the phone in your hand.
- Rain on the windows throws slow moving shadow streaks of sodium orange over the opposite wall and ceiling.
- The torch is a real phone torch: a cold white hot centre, a soft uneven edge, dust drifting through it, a little spill on near walls, reflections on gloss paint and brass. It shakes slightly. It dims when the Tenant is near.
- With the lamps on at the start, the house is warm, cosy and a bit too neat. That warmth is what gets taken away.
- Doorways are the darkest thing in any room. There is always one doorway in view.
- No strobing.

## How: path-traced probes
Real-time lighting on a small model will not get there. So the static house is **pre-rendered with Cycles from fixed probe points with unlimited detail**, and the game projects those pictures back on to simple matching geometry. The camera still walks freely.

For a surface point `p` (in house space, before mirroring or stretching) and a probe at `c`, the colour is the probe's cubemap sampled in direction `p - c`. The game blends the two nearest suitable probes by how close the camera is to each, and prefers the one that can see the surface.

Each probe has three passes:
| Pass | What it holds | In the game |
| --- | --- | --- |
| `lamp` | Lamps on, warm, cosy | multiplied by lamp level |
| `dark` | Lamps off. Street lamp through the windows, moon, fridge gap, cellar crack, bounce. Beautiful by itself | always added |
| `torch` | Everything lit only by a small white light 6 cm right of and 4 cm below the probe point, with softened distance falloff so far walls still read, real bounce, speculars on gloss and brass | multiplied by the torch cone around the view direction, with dust, dimming and shake |

Because the torch is held at the eye, `torch` times a cone mask is almost exactly what a real torch would show, with path-traced quality.

### Probes (three.js house metres; eye height 1.6)
| Name | Position | Notes |
| --- | --- | --- |
| `front` | 0.05, 1.6, -1.1 | front door, alarm panel, hooks |
| `hall` | 0.10, 1.6, -4.6 | cellar door |
| `stairs` | 0.02, 1.6, -3.1 | wall piece removed, staircase going up into black |
| `sill` | 0.0, 1.6, -7.6 | the kitchen doorway, sees both rooms |
| `back` | -1.12, 1.6, -9.95 | back door |
| `window` | 1.0, 1.6, -9.98 | sink and window |
| `long` | 0, 1.6, -1.75 | `HallSegment` alone, between -3.5 and 0, tiled so both open ends meet copies of itself |

Files: `assets/probe/<name>_<pass>_<face>.webp`, faces `px nx py ny pz nz` meaning the picture seen looking along +x, -x, +y, -y, +z, -z in three.js axes, each a 90 degree square with natural up (for `py` the bottom edge meets `nz`, for `ny` the top edge meets `nz`), not mirrored. Side faces 1280 for `torch`, 1024 for `lamp`, 768 for `dark`. Up and down faces half that. Window and door GLASS must be alpha 0 in every pass, so the game can draw the garden, the man and the rain behind it.

Left OUT of the renders because they move: the three doors' leaves, the locks and latch, `YourCoat`, the Tenants, the wall piece in `stairs`. Doors: also give each door leaf as its own baked, high quality texture set.

Budget: 14 MB for all probes, 22 MB for the whole game.

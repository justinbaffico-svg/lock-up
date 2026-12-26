# LOCK UP | asset integration

World coordinates are metres in three.js (X right, Y up, −Z into kitchen). All 24 named nodes are independent siblings. Keep transforms when loading. Lock geometry only includes the rotating grip. Attach its node with door.attach(lock) before swinging the door if desired. Clockwise quarter turn as seen from inside.

| Node | Origin X Y Z | Operation |
| --- | --- | --- |
| FrontDoor | .45 0 0 | +Y negative angle swings into hall |
| BackDoor | -1.65 0 -11 | +Y negative angle swings into kitchen |
| CellarDoor | -.9 0 -4.15 | +Y negative angle swings into hall |
| FrontLock | -.35 1.1 -.06 | rotation.z = +π/2 |
| BackLock | -.85 1.1 -10.94 | rotation.z = −π/2 |
| CellarLock | -.84 1.1 -4.95 | rotation.x = −π/2 |
| WindowLatch | 1 1.09 -10.925 | rotation.z = −π/2 |
| KitchenWindow | 1 1 -11 | bottom centre |
| WallPiece | .96 0 -3.2 | hide to reveal stairs |
| Stairs | .9 0 -3.2 | top at x=4.65, y=2.7 |
| LampHall | 0 2.14 -3.6 | bulb |
| LampKitchen | 0 2.14 -8.85 | bulb |
| Hooks | -.85 1.8 -1.6 | rail |
| YourCoat | -.74 1.8 -1.6 | hanging point |
| AlarmPanel | -.84 1.42 -.8 | case centre |
| HallSegment | 0 0 0 | spans −3.5 to 0 on Z |
| CoatStand, CurtainFeet, ChairFacing, CoatFigure | 0 0 0 | floor centre, face +Z |
| Hall, Kitchen, Garden, HouseFront | 0 0 0 | house origin |

Hide HallSegment, HouseFront and all four Tenant nodes until needed. Garden lawn y = −.08. The man_point cutout has hood centre at u=.68, fingertip at (.016,.20) from top left, feet at v=1.

## Runtime art

| File | Dimensions | Bytes |
| --- | --- | ---: |
| [house.glb](../assets/house.glb) | 41,190 triangles, 113 material primitives across 24 nodes | 3,545,248 |
| [man_point.webp](../assets/man_point.webp) | 1024 × 1536 RGBA | 138,164 |
| [man_near.webp](../assets/man_near.webp) | 1774 × 887 RGBA | 168,174 |
| [man_hand.webp](../assets/man_hand.webp) | 1024 × 1536 RGBA | 161,258 |
| [garden.webp](../assets/garden.webp) | 2400 × 1000 | 204,672 |
| [garden-dawn.webp](../assets/garden-dawn.webp) | 2400 × 1000 | 423,130 |
| [title.webp](../assets/title.webp) | 1600 × 2000 | 147,974 |
| [title-wide.webp](../assets/title-wide.webp) | 2000 × 1125 | 210,024 |
| Total | Excludes fonts and code | 4,998,644 |

UV landmarks measured from top left before mirroring. On man_near the hood centre is about (.68, .24), the palm symbol is (.88, .40), and the pointing tip is (.016, .60). On man_hand the offered palm is at (.34, .39). The open palms each show five digits. Relaxed fingers overlap in perspective and curled fingers are partly hidden. The entire pointing silhouette, including the fingertip, fits in the alpha mask.

Glass and FrostedGlass are separate material primitives so the game can substitute its own wet pane and frost. Shade is the bulb and diffuser material. Reparent locks while preserving world transform. All rotation signs above are local signs before any parent mirror. Reverse the FrontLock turn to open. The door leaf swings about Y independently of the grip. The false front is double-faced solid geometry with no openings. The stairs rise toward +X. The lamp glow, bare trees and distant houses come from the panoramic backdrops.

## Review and rebuild

The review images are Cycles renders of the reimported GLB with a spotlight and soft fill at 1.6 m eye height. They omit runtime shaders, the panorama, characters, UI and postprocessing. The four Tenant objects were placed side by side for inspection. The stairs view swaps the removable wall for the staircase.

[Hall](hall-torch.jpg) · [Kitchen](kitchen-torch.jpg) · [Front door](front-torch.jpg) · [Latch](latch-torch.jpg) · [Stairs](stairs-torch.jpg) · [Tenant lineup](tenants-torch.jpg)

Run from the project root. The first command builds an unpublished candidate in art. The preview script uses that candidate if present and otherwise uses the live asset. The last move replaces the runtime model after review. The old blockout is included only as a record of the rough version.

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P art/house.py
python3 art/check.py art/candidate.glb
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P art/preview.py
sh art/webps.sh
mv art/candidate.glb assets/house.glb
```

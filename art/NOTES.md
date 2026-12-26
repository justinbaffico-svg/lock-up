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

## Second pass handoff

The current [projection model](../assets/house.glb) has 24 sibling nodes, 66,828 triangles and 123 material primitives. The three door leaves each have a distinct embedded 1024 × 1024 paint set. Brass, waxed cloth and the photographed hanging coat also have base colour, normal and metallic-roughness maps. The glass material names remain `Glass` and `FrostedGlass`. Keep the runtime glazing separate. The older [first-pass notes](NOTES-v1.md) are historical.

### Projection

* [Review sheet](probes-3x7.jpg) has lamp, dark and torch columns. The neutral charcoal openings in this sheet are transparency. Doors, glazing, the garden, the Tenant, your coat, the runtime torch cone and the rain are separate.
* [Probe images](../assets/probe/) use the positions from [LOOK](../studio/LOOK.md). For each view the top of the picture is world +Y. The exceptions are `py` with +Z up and `ny` with −Z up. View direction crossed with picture up gives picture right. Files are ordinary top-down WebP frames. The skyward face meets `nz` at its bottom edge and the floor face meets it at its top edge.
* Three.js colours are sRGB. Use a dark base plus lamp and masked torch contributions in linear light. The raw torch is deliberately omnidirectional. The baked falloff is linear with a softened near field. The light stays at the same physical +X and −Y offset across all six faces to keep edge continuity.
* The walls, frame, curtains, counter, sink, radiator and furniture share the render builder with the projection proxy. Imported props are decimated for projection. Small fibres, droplets, rings, towel stripes and the window light filter are render-only. The door leaves cast shadows in Cycles and are invisible to camera rays. Full door openings are transparent. The wall piece is absent only in the stair view. The repeated section uses three neighbours on either end. The clock centre is (1.405, 1.722, −7.071) with radius 0.17 m. The four print centres are at x 0.842, y 1.57, z −6.35, −5.55, −4.75 and −1.25. The print area measures 0.212 × 0.294 m.
* [Night lawn](../assets/lawn.webp) and [dawn lawn](../assets/lawn-dawn.webp) each cover a 12 × 19 m rectangle. Top edge at the fence, bottom edge at the house. The original garden and dawn backdrops were retained. They include a fringe of grass below the fence.
* [Photos](../assets/photos.webp) is an opaque 4 × 2 atlas. Columns from left are smile, stare, look right, hall behind the torch holder. Top and bottom are alternate takes. The transparent [wet prints](../assets/footprints.webp) advance toward the top of the texture. Put the feet of the near silhouettes on the floor. Float the [distant shape](../assets/tenant_far.webp) just above it. Use the alpha bounds supplied, without stretching to square. The [empty chair](../assets/chair.webp) and [occupied chair](../assets/tenant_chair.webp) share scale by height. The palm and empty hood are intended as close overlays.
* The [review renders](hardware.jpg) are of the GLB under a work light. Only moving pieces should be judged in this preview. The static geometry requires the probes. The game controls when the chair, prints, photos, clock, doors, water and curtains change.

### Packed authoring scene

[LOCK-UP-Cycles.blend](work/LOCK-UP-Cycles.blend) is a packed local inspection copy set to the hall dark pass, facing the kitchen. It is in the ignored work directory. Recreate it with `/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P art/probes.py -- save-scene hall dark nz`. Change the last three arguments for a different point, pass and direction. Render visibility controls the shot. The viewport includes hidden-for-render variants.

### Rebuild

Use `sh art/build2.sh` from the root with Blender 5.3 and Metal, Python 3 with NumPy, SciPy and Pillow, curl, FFmpeg and cwebp. The supplied generated PNG sources stay local. [Credits](CREDITS.md) lists every external source. Downloads and intermediate output are ignored. To validate existing files without regenerating, run `python3 art/check.py assets/house.glb` and `python3 art/verify.py`. To review all six faces beside the key art, run `python3 art/sheet.py all` and inspect the six axis PNGs in `art/work/`. The quick two-sample layout set was delivered first and subsequently replaced by full-resolution AgX renders using 20 samples for dark and 12 for lamp and torch, with denoising.

## Runtime inventory

[Scare assets](scares.jpg) · [Projection contacts](probes-3x7.jpg) · [Model detail](hardware.jpg)

| Asset | Format | Bytes |
| --- | --- | ---: |
| house.glb | 24 roots, 16 JPEG maps | 6,004,704 |
| probe/ | 126 WebPs | 2,352,002 |
| chair.webp | 673 × 1200 RGBA | 135,820 |
| footprints.webp | 378 × 1200 RGBA | 96,598 |
| garden-dawn.webp | 2400 × 1000 RGB | 423,130 |
| garden.webp | 2400 × 1000 RGB | 204,672 |
| lawn-dawn.webp | 1200 × 1900 RGB | 148,264 |
| lawn.webp | 1200 × 1900 RGB | 25,956 |
| man_hand.webp | 1024 × 1536 RGBA | 161,258 |
| man_near.webp | 1774 × 887 RGBA | 168,174 |
| man_point.webp | 1024 × 1536 RGBA | 138,164 |
| palm.webp | 934 × 1400 RGBA | 205,588 |
| photos.webp | 1600 × 800 RGB | 94,454 |
| tenant_chair.webp | 749 × 1200 RGBA | 123,602 |
| tenant_close.webp | 1200 × 1200 RGBA | 259,418 |
| tenant_coat.webp | 423 × 1200 RGBA | 56,348 |
| tenant_curtain.webp | 455 × 1200 RGBA | 116,208 |
| tenant_face.webp | 934 × 1400 RGBA | 216,416 |
| tenant_far.webp | 373 × 1200 RGBA | 48,094 |
| tenant_stand.webp | 501 × 1200 RGBA | 73,830 |
| title-wide.webp | 2000 × 1125 RGB | 210,024 |
| title.webp | 1600 × 2000 RGB | 147,974 |

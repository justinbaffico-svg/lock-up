# LOCK UP art credits

## Second lighting and environment pass

[Poly Haven](https://polyhaven.com/license) provides CC0 assets. The links below identify the source and the artist as listed by Poly Haven. The scene uses the 2K editions. Downloads and metadata live under the ignored `art/downloads/` directory and must stay out of the game build.

| Source | Artist | Use |
| --- | --- | --- |
| [Rubber Boots](https://polyhaven.com/a/rubber_boots) | L | Muddy pair below the coat hooks |
| [Pot Enamel 01](https://polyhaven.com/a/pot_enamel_01) | Kuutti Siitonen | Lidded pot on the left kitchen counter |
| [Wooden Bowl 01](https://polyhaven.com/a/wooden_bowl_01) | Oliver Harries | Bowl on the right counter |
| [Dirty Carpet](https://polyhaven.com/a/dirty_carpet) | Rohit Seervi | Pile colour variation, normal detail and mat |
| [Rough Linen](https://polyhaven.com/a/rough_linen) | colormass and Rico Cilliers | Towel, shade, ceiling and paper surface grain |
| [Quatrefoil Jacquard Fabric](https://polyhaven.com/a/quatrefoil_jacquard_fabric) | colormass and Rico Cilliers | Folded curtains |
| [Grass Ground](https://polyhaven.com/a/grass_ground) | Charlotte Baglioni | Wet lawn renders at night and dawn |
| [Patterned Plaster Wall](https://polyhaven.com/a/patterned_plaster_wall) | Amal Kumar | Evaluated and rejected. The pattern resembled brickwork |
| [Wall Clock](https://polyhaven.com/a/wall_clock) | Poly Haven | Metadata only. The kitchen uses an original unmarked clock |

[ambientCG](https://docs.ambientcg.com/license/) assets by Lennart Demes are CC0. The scene uses the 2K JPEG editions of [Fabric030](https://ambientcg.com/view?id=Fabric030) for coat fabric, [Metal032](https://ambientcg.com/view?id=Metal032) for brushed metal relief and roughness, and [Wood049](https://ambientcg.com/view?id=Wood049) for timber and paint grain.

Original scene construction, fixtures, props, curtain folds, procedural materials, weathering, lighting and camera placement are in [detail.py](detail.py), [materials2.py](materials2.py), [lighting.py](lighting.py), [lawn.py](lawn.py) and [probes.py](probes.py). The procedural room layout and the runner, walnut, lino and slate textures derive from the project's [first house](house.py) and [texture generator](bakes.py). The other original maps from that pass are retained for reference.

OpenAI built-in image generation made all fictional characters, the original garden panoramas and title artwork, and the second pass photographic assets in [tenant](tenant/) and [snapshots.png](snapshots.png). This includes the family photo atlas, the empty chair, footprints, wet palm, coat stand, curtained figure, seated coat, turned figure, collar, hood and distant figure. The darker raincoat replaced the ochre draft. The peg image also supplies the texture and silhouette for [coatmesh.py](coatmesh.py). The generated people are fictional. The runtime WebPs were encoded locally using libwebp. The peg photograph was converted to JPEG with FFmpeg for the GLB.

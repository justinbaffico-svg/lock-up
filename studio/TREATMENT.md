# LOCK UP

*You're house-sitting. All you have to do is lock up. The man in the garden doesn't want you to.*

A short, immediate, surreal first-person horror game for phones and desktop. 6 to 8 minutes. SPOILERS BELOW.

## The idea in one breath
A job you understand in five seconds: lock the doors and windows. Each lock you turn makes the house more wrong. Outside every window stands a very tall man, closer each time, pointing. He looks like the threat. He is the only help you have: **he is pointing at what is in the room with you.** The "owner" texting you is the house.

## Player and controls
One thumb. Nothing else is needed.
- **Drag** to look. The torch (your phone) shines where you look.
- **Tap** a door, window, switch or spot on the floor to walk there smoothly. Taps are forgiving: pick the nearest thing to the tap.
- **Press and hold** on a lock to turn it (about 1.6 s). A ring fills. Letting go early lets it spring back. While you hold, you face the lock, so your back is to the room. That is the tension.
Desktop: mouse drag or pointer, click, hold; also WASD or arrows to turn and step between spots, E to hold.

## The three characters
- **You.** A house-sitter. Never named or shown. Your coat is on the hook.
- **The man.** Over two metres tall, very thin, long pale raincoat, face always in shadow or turned. He never moves while watched. One arm is always out, pointing. Frightening at first sight; by the end you should feel ashamed of having been afraid of him. He never runs, never lunges.
- **The Tenant.** The house's own shape inside. It copies what it finds: a coat stand that was not there, a curtain with feet, a chair facing you, somebody standing in your coat. Always still when lit by the torch or looked at. When unseen it is somewhere closer. Never fully explained. No gore.

## The rule (this is the game)
When the Tenant is in the room, the man outside points at it, exactly. Look where he points and hold the torch on it for a second and it is just a thing again, and gone when you look back. Turn a lock without checking and it moves one stage closer. Three stages: across the room, behind you (you hear a second breath and your torch dims), hand over the torch. The third stage ends the run: dark, one text, "Start again?", and you restart from the last lock.
The first window teaches it safely: he points past your shoulder, you turn, there is a coat stand. You turn back, he is closer. You turn again, there is no coat stand.

## The texts
From "Mrs Vale (house)". They appear as phone notifications at the top of the screen, short and plain, and stay readable. They begin kind and ordinary, and slowly know too much. Examples, improve on them:
1. "Hi! Thanks so much for doing this. Just need you to lock up before bed :)"
2. "Back door first, it sticks. Then kitchen window, cellar, front door. Alarm last."
3. "Ignore him. He's harmless. He does that."
4. "Did you do the upstairs one?"  (there is no upstairs)
5. "You're not holding it properly"
6. "Don't look at him. He'll only upset you."
7. "Which coat is yours?"
8. "Nearly there. Then we'll all be in."

## Beats
| Time | Beat |
| --- | --- |
| 0:00 | No menu fuss. Title over a dark hall. One tap starts it. First text. Warm lamps are on. The house is nice |
| 0:30 | Back door. Learn drag, tap, hold. Through its glass, at the far end of the garden: a man, pointing |
| 1:30 | Kitchen window. He is halfway up the lawn. The coat stand lesson. The lamps go off. Torch from here |
| 2:45 | Cellar door in the hall. It locks from the outside. Something on the stairs below politely knocks once |
| 3:30 | "Did you do the upstairs one?" There are now stairs where there was blank wall. Climb them, and you come out in the same hall, mirrored left to right. Your coat is not on the hook |
| 4:30 | In the mirrored house do the window again. He is at the glass, palm flat, pointing. The writing on his palm, or his other hand, shows a simple drawing: a door, open |
| 5:30 | The hall is far longer than it was. Doors repeat. Only the front door matters. The man stands on the step outside it, seen through its glass panel |
| 6:15 | The choice. Text: "Lock it. Then the alarm." Hold the lock one way to lock, the other way to open. Both are always possible |

## Endings
- **Everyone's in** (lock it, set the alarm). All the lamps come back on, warm. Every hook in the hall has a coat. "Thank you. That's everyone in for the night." The camera is now outside, looking in at a lit window where someone is standing very still: you.
- **Out** (open the door). He lowers his arm for the first time. He holds out his hand. Tap to take it. Dawn garden, wet grass, birds. Look back: the house is a flat front with no doors and no windows, and never had any. One last text: "come back you forgot your coat". He gives you your coat.
- A small mark on the title screen records which endings have been found.

## Tone
Modern, ordinary, close, dreamlike. Fear from being watched, from wrong rooms, and from your own back. Surprise is allowed twice in the game at most, and never as a loud scream. Nobody is hurt on screen. No gore, no strobing, no children, no self-harm. Original characters only.

## Look
Real-time 3D, lit by the torch. An ordinary British or American semi-detached house at night: cream walls, patterned hall carpet, white gloss doors, brass locks, a fridge hum. Realistic materials, soft shadow from the torch, fine film grain, slight wide lens. Outside: deep blue garden, wet lawn, fence, one distant street lamp behind him so he is a silhouette. Must read on a phone at low brightness.
Quiet, plain interface. Texts look like real phone notifications but copy no real brand.

---
# Contracts

Plain ES modules, three.js r180 and GLTFLoader in `vendor/`, no bundler, no runtime network calls. 60 fps on a mid-range phone, under 10 MB. Units metres, y up.

## The house (one model, reused mirrored for "upstairs")
Hall runs along z. x right, camera eye height 1.6.
| Part | Place |
| --- | --- |
| Hall | x -0.9 to 0.9, z 0 to -7, ceiling 2.5 |
| Front door | at z = 0, centred x = 0, with a frosted glass panel at head height and a brass thumb-turn lock |
| Alarm panel, coat hooks | hall wall x = -0.9, z about -0.8 (panel) and -1.6 (hooks) |
| Blank wall / stairs | hall wall x = 0.9, z -2.2 to -4.2. A removable wall piece, with a straight staircase behind it rising toward -x... away from the hall (toward +x) to 2.7 m |
| Cellar door | hall wall x = -0.9, centred z = -4.6 |
| Kitchen | x -2.2 to 2.2, z -7 to -11. Open doorway from the hall |
| Back door | kitchen far wall z = -11, centred x = -1.2, half glazed |
| Kitchen window | kitchen far wall z = -11, x 0.2 to 1.8, y 1.0 to 2.1, over the sink |
| Garden | beyond z = -11, lawn to z = -30, fence, a street lamp far behind |

`assets/house.glb` nodes: `Hall`, `HallSegment` (a 3.5 m repeatable piece with one closed door each side, for the long hall), `Kitchen`, `WallPiece`, `Stairs`, `FrontDoor`, `BackDoor`, `CellarDoor` (each door's origin on its hinge line), `FrontLock`, `BackLock`, `CellarLock`, `WindowLatch` (origin at the turning axis), `KitchenWindow` (frame), `AlarmPanel`, `Hooks`, `YourCoat`, `CoatStand`, `CurtainFeet`, `ChairFacing`, `CoatFigure` (the four Tenant shapes, origin on the floor at centre), `LampHall`, `LampKitchen` (origins at the bulbs), `Garden`, `HouseFront` (the flat false front for the ending: a house shape with no openings).
PBR materials for real-time light, not baked. Textures packed as JPEG or WebP, 1024 at most, 7 MB at most for the file, under 150k triangles.

Characters are painted cut-outs or models as the artist judges best, in `assets/`: `man_point.webp` (full height, arm out pointing toward the viewer's left; the game mirrors it), `man_near.webp` (waist up at the glass, palm flat, other arm pointing), `man_hand.webp` (arm lowered, one hand held out, kind), all transparent.

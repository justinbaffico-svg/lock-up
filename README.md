# Lock Up

You're house-sitting. All you have to do is lock up.

A short first-person horror game for phones and desktop. About six to eight minutes, best in the dark with headphones. It has sudden moments. "Reduced scares" in Settings makes them slow and quiet.

**Play:** https://lockup.baffico.me

![The title, the man in the garden, a coat stand, and a hallway that got longer](docs/phone.jpg)

## How to play

| | Phone | Desktop |
| --- | --- | --- |
| Look | Drag | Drag, or A and D, or the left and right arrows |
| Walk | Tap where you want to go | Click, or W and S, or the up and down arrows |
| Turn a lock | Press and hold it | Press and hold, or hold E |
| Pause | Button, bottom right | Esc |

Everything can be played with one thumb, and with the sound off. Settings has volume, hints, reduced scares and reduced motion. Progress is kept on your device. There are two endings.

## Run it

Needs Node 20 or later. There is nothing to install.

1. `npm start`, then open http://localhost:5180
2. To play on a phone on the same Wi-Fi: `npm run phone`, then open the address it prints.
3. To run the finished build with its real security headers: `npm run preview`

## Test it

The tests use a copy of `playwright-core` that is already on your machine, with Chrome and Playwright's WebKit.

```sh
PLAYWRIGHT_CORE=/path/to/node_modules/playwright-core npm test
```

- `tests/rules.mjs` checks the rule of the game.
- `tests/sound.mjs` measures how loud the sudden moments are.
- `tests/web.mjs` checks layouts, settings, saving, the build, its headers and offline play.
- `tests/play.mjs` plays the whole game to both endings and to a failure, with real touches.
- `tests/walk.mjs`, `tests/burst.mjs` and `tests/pose.mjs` take pictures for looking at.

## Deploy it

`npm run deploy` builds `dist/` and sends it to the Cloudflare Worker `lock-up` on `lockup.baffico.me`. It needs a signed-in `wrangler`.

## What is inside

Plain ES modules and [three.js](https://threejs.org) in `vendor/`. No bundler, no trackers, no calls to other sites. The house is pre-rendered with path tracing from seven points and projected on to simple geometry (`src/probes.js`). Every sound is made in the browser (`src/audio.js`).

## Who made it

Directed by Justin Baffico, who asked for an ordinary job where something is not right. Claude Opus 5.6 designed and wrote the game and its sound. GPT-6.3 Astra built and lit the house and made the photographs. The design notes in [`studio/`](studio) give everything away.

Code is MIT, Justin Baffico, 2026. three.js is MIT. Familjen Grotesk and Homemade Apple are open fonts, with their licences in `assets/fonts/`. Art sources and credits are in `art/CREDITS.md`.

// node tests/walk.mjs <folder> [chapter] [lock|open|careless] [speed] [width height] [until chapter] : plays and keeps a picture of every beat.
import { bot } from './bot.mjs';
const [dir, start = 'back', how = 'lock', speed = 2, width = 390, height = 844, stop = ''] = process.argv.slice(2);
const B = await bot({ shots: dir, start, speed: +speed, width: +width, height: +height, touch: +width < 1000 });
try { const s = await B.play(s => stop && s.chapter === stop, { choose: how, careful: how !== 'careless', max: 400 }); await B.sleep(1500); await B.shot('last'); console.log(s.t, s.end || (s.lost ? 'lost' : s.chapter)); } catch (e) { console.log(e.message); await B.shot('stuck'); }
console.log(B.log.join('\n')); console.log(JSON.stringify(B.pointing)); if (B.errors.length) console.log('ERRORS', [...new Set(B.errors)].slice(0, 8).join('\n').slice(0, 2500)); await B.done();

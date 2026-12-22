// Generates the favicon / app-icon set from the portrait photo. Run: npm run icons
import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';
const out = (f) => new URL(`../public/${f}`, import.meta.url).pathname;
const SRC = new URL('../public/img/portrait.jpg', import.meta.url).pathname;
// Square crop around the face (portrait is 800x800, face centred near x=400,y=340)
const crop = (size, cx = 400, cy = 340) => sharp(SRC).extract({ left: Math.max(0, Math.min(800 - size, Math.round(cx - size / 2))), top: Math.max(0, Math.min(800 - size, Math.round(cy - size / 2))), width: size, height: size });
const circle = (n) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${n}" height="${n}"><circle cx="${n / 2}" cy="${n / 2}" r="${n / 2}"/></svg>`);
const round = async (n, size = 520) => crop(size, 400, 430).resize(n, n).composite([{ input: circle(n), blend: 'dest-in' }]).png({ compressionLevel: 9 }).toBuffer();
const square = (n, size) => crop(size, 400, 430).resize(n, n).png({ compressionLevel: 9 }).toBuffer();

// tabs: tight circular crop on the face so it stays recognisable at 16 px
const tab = (n) => round(n, 640); // wide crop: whole head + hair + shoulders, so the face reads at 16 px
await writeFile(out('favicon-16x16.png'), await tab(16));
await writeFile(out('favicon-32x32.png'), await tab(32));
const p64 = (await tab(64)).toString('base64');
await writeFile(out('favicon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><image width="64" height="64" href="data:image/png;base64,${p64}"/></svg>`);
await writeFile(out('apple-touch-icon.png'), await square(180, 560));      // iOS rounds the corners itself
await writeFile(out('android-chrome-192x192.png'), await round(192, 560));
await writeFile(out('android-chrome-512x512.png'), await round(512, 560));
await writeFile(out('maskable-512x512.png'), await square(512, 720));      // full-bleed, face inside the safe zone
const frames = [[16, await tab(16)], [32, await tab(32)], [48, await tab(48)]];
const head = Buffer.alloc(6 + 16 * frames.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(frames.length, 4);
let offset = head.length;
frames.forEach(([s, buf], i) => { const o = 6 + 16 * i; head[o] = s; head[o + 1] = s; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(buf.length, o + 8); head.writeUInt32LE(offset, o + 12); offset += buf.length; });
await writeFile(out('favicon.ico'), Buffer.concat([head, ...frames.map(([, b]) => b)]));
console.log('icons done');

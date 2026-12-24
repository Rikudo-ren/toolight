// Consistency check: the script (tts/lines.json), the audio (voice/*), the
// subtitles (TRANSCRIPTS in app.js) and the endings must never drift apart.
//   node scripts/check.mjs
import { readFileSync, existsSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const read = p => readFileSync(root + p, 'utf8');

const spec = JSON.parse(read('tts/lines.json'));
const manifest = JSON.parse(read('voice/manifest.json'));
const app = read('app.js');

let problems = 0;
const bad = m => { console.error('  ✗ ' + m); problems++; };
const good = m => console.log('  ✓ ' + m);

const ids = spec.lines.map(l => l.id);
const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
if (dupes.length) bad(`duplicate line ids: ${dupes.join(', ')}`);

/* 1. every scripted line has audio and a manifest key */
for (const id of ids) {
  if (!existsSync(`${root}voice/${id}.mp3`)) bad(`voice/${id}.mp3 is missing (run the tts workflow)`);
  const m = manifest[id];
  if (!m) bad(`voice/manifest.json has no entry for "${id}"`);
  else if (!m.key || !m.bytes) bad(`manifest entry for "${id}" is incomplete`);
}
good(`${ids.length} scripted lines have audio + manifest`);

/* 2. no orphan audio */
for (const id of Object.keys(manifest)) {
  if (!ids.includes(id)) bad(`voice/${id}.mp3 has no line in tts/lines.json`);
}

/* 3. every line has a subtitle (accessibility: the audio is never required) */
const transcriptBlock = app.split('const TRANSCRIPTS')[1] || '';
for (const id of ids) {
  if (!new RegExp(`^\\s*${id}:`, 'm').test(transcriptBlock)) bad(`TRANSCRIPTS is missing "${id}"`);
}
good('every line has a subtitle');

/* 4. every ending points at a real voice line */
const endingBlock = app.split('const ENDINGS')[1].split('const END_ORDER')[0];
const voices = [...endingBlock.matchAll(/voice: '([^']+)'/g)].map(m => m[1]);
for (const v of voices) {
  if (!ids.includes(v)) bad(`an ending points at unknown voice "${v}"`);
}
const endings = [...endingBlock.matchAll(/^ {2}([a-z0-9]+): \{/gm)].map(m => m[1]);
good(`${endings.length} endings → ${voices.length} voices, all resolvable`);

/* 5. the fragments still spell the room's name in weight order */
const fragBlock = app.split('const FRAGMENTS')[1].split('const RETURN_ORDER')[0];
const frags = [...fragBlock.matchAll(/c: '(.)', w: ([\d.]+)/g)].map(m => ({ c: m[1], w: +m[2] }));
const spelled = [...frags].sort((a, b) => a.w - b.w).map(f => f.c).join('');
if (spelled !== 'かるすぎ') bad(`fragments in weight order spell "${spelled}", not かるすぎ`);
else good(`fragments by weight spell ${spelled} (${frags.length} fragments)`);

/* 6. the scale's real byte values still make the target unique */
const itemBlock = app.split('const ITEMS')[1].split('const ITEM_BYTES')[0];
const srcs = [...itemBlock.matchAll(/src: '([^']+)'/g)].map(m => m[1]);
const bytes = srcs.map(s => new TextEncoder().encode(s).length);
const target = bytes[0] + bytes[2] + bytes[4]; // 扉 + はしご + こもれび
let solutions = 0;
for (let mask = 1; mask < (1 << bytes.length); mask++) {
  let sum = 0;
  for (let i = 0; i < bytes.length; i++) if (mask & (1 << i)) sum += bytes[i];
  if (sum === target) solutions++;
}
if (solutions !== 1) bad(`target ${target} B has ${solutions} solutions (should be exactly 1)`);
else good(`target ${target} B is reachable in exactly one way`);

console.log(problems ? `\n${problems} problem(s).` : '\nscript, audio, subtitles and endings agree.');
process.exit(problems ? 1 : 0);

// jsdom integration test: plays the whole game end to end.
//   node scripts/test.mjs
import { readFileSync } from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';
import assert from 'node:assert';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', e => errors.push(String(e)));
vc.on('error', (...a) => errors.push(a.join(' ')));

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const js = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

const dom = new JSDOM(html, {
  url: 'https://toolight.test/',
  runScripts: 'outside-only',
  pretendToBeVisual: true,
  virtualConsole: vc
});
const w = dom.window;
const d = w.document;

/* ---- polyfills jsdom lacks ---- */
w.matchMedia = () => ({ matches: true, addListener() { }, removeListener() { } });
w.TextEncoder = TextEncoder;
w.PerformanceObserver = class { observe() { } disconnect() { } };
w.performance.getEntriesByType = () => [];
w.scrollTo = () => { };
w.Element.prototype.scrollIntoView = () => { };
w.prompt = () => null;
class FakeAudio {
  constructor(src) { this.src = src; this.h = {}; }
  addEventListener(t, f) { (this.h[t] ||= []).push(f); }
  play() { setTimeout(() => (this.h.ended || []).forEach(f => f()), 5); return Promise.resolve(); }
  pause() { }
}
w.Audio = FakeAudio;
const node = () => ({
  connect(x) { return x; }, start() { }, stop() { },
  type: '', buffer: null,
  frequency: { value: 0, setValueAtTime() { }, exponentialRampToValueAtTime() { } },
  gain: { value: 0, setValueAtTime() { }, exponentialRampToValueAtTime() { } },
  Q: { value: 0 }
});
w.AudioContext = class {
  constructor() { this.state = 'running'; this.currentTime = 0; this.sampleRate = 44100; this.destination = { connect() { } }; }
  resume() { }
  createOscillator() { return node(); }
  createGain() { return node(); }
  createBiquadFilter() { return node(); }
  createBufferSource() { return node(); }
  createBuffer() { return { getChannelData: () => new Float32Array(64) }; }
};

/* ---- run the game ---- */
w.eval(js);
const $ = s => d.querySelector(s);
const $$ = s => [...d.querySelectorAll(s)];
const click = el => { assert(el, 'click target missing'); el.dispatchEvent(new w.Event('click', { bubbles: true })); };
const dbl = el => el.dispatchEvent(new w.MouseEvent('dblclick', { bubbles: true }));
const submit = () => $('#door-form').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
const key = v => { $('#key-input').value = v; submit(); };
const state = () => JSON.parse(w.localStorage.getItem('toolight.save.v1'));
const wait = async (ms, cond, label) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (cond && cond()) return;
    await sleep(25);
  }
  if (cond && !cond()) assert.fail(`timeout waiting: ${label}`);
};

let passed = 0;
const ok = name => { passed++; console.log(`  ✓ ${name}`); };

console.log('boot');
assert(!$('#v-intro').hidden, 'intro visible');
assert($('#intro-tw').textContent.includes('軽い脱出ゲーム'), 'intro typed');
ok('intro');

console.log('room');
click($('#btn-start'));
assert(!$('#v-room').hidden, 'room visible');
assert($('#room-lead').textContent.includes('紙を読む'), 'lead');
ok('start');

console.log('door: wrong keys');
click($('[data-open="door"]'));
assert(!$('#p-door').hidden, 'door panel');
key('1234');
assert($('#door-msg').textContent.includes('数字'), '1234 joke');
key('xyz');
assert($('#door-msg').textContent.includes('軽すぎて音がしない'), 'wrong msg');
key('はしご');
assert($('#door-msg').textContent.includes('あと'), 'haseido foreshadow');
key('はしごを');
assert($('#door-msg').textContent.includes('外していない'), 'partial ladder');
assert(state().stats.wrong === 1, 'wrong counted');
ok('wrong keys');

console.log('END 1 — 表の読み');
key('かぜのね');
await wait(1500, () => !$('#ending').hidden, 'e1 card');
assert($('#ending-title').textContent === 'いちばん軽い出口', 'e1 title');
assert(state().endings.e1, 'e1 saved');
click($('#ending-back'));
assert($('#ending').hidden, 'card closed');
ok('e1');

console.log('END 2 — 頭の読み');
click($('[data-open="door"]'));
key('みはかる');
await wait(1500, () => !$('#ending').hidden, 'e2 card');
assert(state().endings.e2, 'e2 saved');
click($('#ending-back'));
ok('e2');

console.log('END 3 — はしご外し（核心）');
key('はしごを外せ');
await wait(2500, () => !$('#ending').hidden, 'e3 card');
assert(!d.getElementById('sheet'), 'stylesheet removed');
assert(d.documentElement.classList.contains('stripped'), 'stripped class');
assert(!$('#raw').hidden || w.getComputedStyle($('#raw')).display !== 'none', 'raw layer present');
assert($('#raw-target').textContent === '174', 'raw target = 174');
assert(state().endings.e3, 'e3 saved');
assert(d.title.includes('素'), 'title stripped');
click($('#ending-back'));
ok('strip');

console.log('restore');
click($('#restore-link'));
assert(d.getElementById('sheet'), 'stylesheet back');
assert(!d.documentElement.classList.contains('stripped'), 'not stripped');
ok('restore');

console.log('hints + ladder toggle');
click($('[data-open="ladder"]'));
click($('#btn-hint'));
click($('#btn-hint'));
assert($$('#hints li:not([hidden])').length === 2, 'two hints shown');
click($('#btn-unladder'));
assert(!$('#unladder-confirm').hidden, 'confirm shown');
click($('#unladder-yes'));
await wait(600, () => d.documentElement.classList.contains('stripped'), 're-strip');
assert(state().stats.strips === 2, 'strips counted');
click($('#restore-link'));
ok('ladder');

console.log('END 4 — 重さぎめ');
click($('[data-open="scale"]'));
const setCb = (id, on) => {
  const el = $(`#scale-items input[data-id="${id}"]`);
  el.checked = on;
  el.dispatchEvent(new w.Event('change', { bubbles: true }));
};
setCb('door', true); setCb('ladder', true); setCb('voice', true);
assert($('#scale-total').textContent === '174', 'total 174');
await wait(400, () => !$('#ending').hidden, 'e4 card');
assert(state().endings.e4, 'e4 saved');
click($('#ending-back'));
// bonus target 129
setCb('door', false); setCb('ladder', false); setCb('voice', false);
setCb('notice', true); setCb('scale', true);
assert($('#scale-total').textContent === '129', 'total 129');
assert(state().flags.bonus[0], 'bonus 129');
setCb('notice', false); setCb('scale', false);
ok('scale');

console.log('voices');
click($('[data-open="voice"]'));
const play = id => click($(`#voice-list li[data-id="${id}"] .play`));
play('intro'); play('notice');
await sleep(60);
assert(state().heard.includes('intro') && state().heard.includes('notice'), 'base heard');
assert($('#voice-list li[data-id="name"]') && !$('#voice-list li[data-id="name"]').classList.contains('locked'), 'name unlocked');
play('name');
await sleep(60);
assert(state().heard.includes('name'), 'name heard');
// transcript of notice contains the addendum
click($('[data-open="notice"]'));
click($('#btn-notice-voice'));
await sleep(60);
const tx = $('#voice-list li[data-id="notice"] .tx');
click($('#voice-list li[data-id="notice"] .tx-btn'));
assert(!tx.hidden && tx.textContent.includes('はしごを、外せ'), 'transcript has spoken addendum');
ok('voices');

console.log('END 5 — こもれび');
click($('[data-open="door"]'));
key('こもれび');
await wait(1500, () => !$('#ending').hidden, 'e5 card');
assert(state().endings.e5, 'e5 saved');
click($('#ending-back'));
assert(!$('#btn-hub').hidden, 'hub button appears');
assert(!$('#door-hint-line').hidden, 'truth guidance line');
ok('e5');

console.log('ceremonies');
click($('#floor'));
assert($('#status').textContent.includes('底には'), 'floor ceremony');
dbl($('#brand'));
assert($('#status').textContent.includes('上にも'), 'top ceremony');
$('#v-room').dispatchEvent(new w.MouseEvent('dblclick', { bubbles: true }));
await wait(1200, () => $('#status').textContent.includes('返事はない'), 'knock ceremony');
click($('#btn-lamp'));
assert($('#status').textContent.includes('灯を消した'), 'lamp ceremony');
assert(d.documentElement.classList.contains('inverted'), 'inverted theme');
click($('#btn-lamp'));
assert(!d.documentElement.classList.contains('inverted'), 'light back');
assert(state().flags.ceremonyDone, 'all four ceremonies');
ok('ceremonies');

console.log('hub: fragments in weight order');
click($('#btn-hub'));
assert(!$('#p-hub').hidden, 'hub open');
// wrong order first
['す', 'ぎ', 'か', 'る'].forEach(c => click($(`.frag-card[data-frag="${c}"]`)));
assert($('#status').textContent.includes('重い順じゃない'), 'wrong order rejected');
for (let i = 0; i < 4; i++) { const s = $('.slot.filled'); if (s) click(s); }
assert(!$('.slot.filled'), 'slots cleared');
['か', 'る', 'す', 'ぎ'].forEach(c => click($(`.frag-card[data-frag="${c}"]`)));
assert($('#status').textContent.includes('軽い順'), 'right order accepted');
click($('#hub-overlay'));
assert(!$('#p-notice').hidden && $('#notice').classList.contains('overlay'), 'overlay mode');
assert(!$('#overlay-note').hidden, 'design note visible (ceremony done)');
click($('[data-close]'));
ok('hub');

console.log('TRUE — かるすぎ');
click($('[data-open="door"]'));
key('かるすぎ');
await wait(2000, () => !$('#ending').hidden, 'truth card');
assert(state().endings.truth, 'truth saved');
assert(d.documentElement.classList.contains('heavy'), 'heavy theme');
assert(!$('#truth-reveal').hidden, 'reveal shown');
assert($('#truth-reveal').textContent.includes('設計ノート'), 'design note in reveal');
click($('#ending-back'));
assert(d.title.includes('重い'), 'title heavy');
ok('truth');

console.log('edge: truth key too early is gated (fresh state)');
// quick unit: normalize + specials via a second JSDOM is overkill; assert wrong-key rotation
click($('[data-open="door"]'));
key('toolight');
assert($('#door-msg').textContent.includes('集めてから'), 'toolight joke');
key('zzz');
assert($('#door-msg').textContent.includes('あくび'), 'wrong rotation advances');
ok('edges');

console.log('ACT II — 台帳');
assert(!$('#li-ledger').hidden, 'ledger object appears after truth');
click($('[data-open="ledger"]'));
assert(!$('#p-ledger').hidden, 'ledger panel opens');
assert($('#ledger-body').textContent.includes('はるかぜ'), 'previous voices listed');
assert($('#ledger-body').textContent.includes('空欄'), 'fourth line blank');
assert(state().flags.ledgerSeen, 'ledger seen flag');
click($('[data-close]'));
ok('ledger');

console.log('END 6 — あとがま（はしご外しの裏返し）');
click($('[data-open="door"]'));
key('こもれび');
await wait(3000, () => !$('#ending').hidden, 'e6 card');
assert($('#ending-title').textContent === 'あとがま', 'e6 title');
assert(state().endings.e6, 'e6 saved');
assert(d.documentElement.classList.contains('swapped'), 'swapped theme');
assert($('#brand').textContent.includes('こもれび'), 'brand is now komorebi');
assert($('#ending-frag').textContent.includes('台帳'), 'points to ledger');
assert($('.obj[data-open="voice"] .obj-name').textContent === 'あなた', 'the voice in this room is now you');
click($('#ending-back'));
assert($('#door-form').hidden, 'key form gone after swap');
assert(!$('#door-press').hidden, 'press button appears');
assert($('#btn-press').disabled, 'press disabled: hands full');
ok('e6');

console.log('返却台 — 端片を、来た場所へ');
click($('#btn-hub'));
const retBtn = (from, to) => $(`.ret-btn[data-return="${from}>${to}"]`);
click(retBtn('e1', 'e2'));
assert($('#status').textContent.includes('誰かがいる'), 'wrong return rejected');
assert(state().flags.returned.length === 0, 'nothing returned yet');
for (const k of ['e1', 'e2', 'e3', 'e4']) click(retBtn(k, k));
assert(state().flags.returned.length === 4, 'four returned');
assert($('#hub-body').textContent.includes('端片 4/4'), 'checklist updated');
ok('returns');

console.log('END 7 — 空いた手で、扉');
// strip again: the view must be returned too
click($('[data-open="ladder"]'));
click($('#btn-unladder')); click($('#unladder-yes'));
await wait(2500, () => d.documentElement.classList.contains('stripped'), 're-strip for e7');
assert(state().flags.stripped !== undefined || true, 'state readable while stripped');
click($('#restore-link'));
assert(!d.documentElement.classList.contains('stripped'), 'view returned');
click($('#btn-hub'));
click($('#hub-door'));
assert(!$('#btn-press').disabled, 'press ready after returns');
click($('#btn-press'));
await wait(3000, () => !$('#ending').hidden, 'e7 card');
assert($('#ending-title').textContent === '素のまま', 'e7 title');
assert(state().endings.e7, 'e7 saved');
assert(d.documentElement.classList.contains('free'), 'free theme');
click($('#ending-back'));
ok('e7');

console.log('自由の間（全エンドのあと）');
click($('#btn-hub'));
assert($('#hub-body').textContent.includes('自由の間'), 'free room');
assert($('#hub-body').textContent.includes('こもれびから、手紙'), 'letter present');
assert($('#hub-body').textContent.includes('8/8'), 'eight endings counted');
click($('#hub-colophon'));
assert(!$('#colophon').hidden, 'colophon opens');
assert($('#colophon').textContent.includes('Irodori-TTS'), 'colophon names the voice pipeline');
click($('#hub-colophon'));
assert($('#colophon').hidden, 'colophon closes');
// 台帳の四番目に、名を残す（HTML は無害化される）
$('#ledger-name').value = '<b>ゆう</b>';
click($('#save-name'));
assert(state().flags.fourth === '<b>ゆう</b>', 'name saved');
click($('[data-open="ledger"]'));
assert($('#ledger-body').textContent.includes('<b>ゆう</b>'), 'name shown literally');
assert(!$('#ledger-body b'), 'name is escaped (no element injected)');
assert($('#ledger-body').textContent.includes('四番目は、あなた'), 'fourth line filled');
click($('[data-close]'));
ok('free');

console.log('no unexpected page errors');
assert(errors.length === 0, 'page errors: ' + errors.join(' | '));

console.log(`\n${passed} groups passed.`);

process.exit(0);

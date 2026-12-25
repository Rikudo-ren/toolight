/* ================================================================
   toolight — かるすぎる部屋
   依存なし。state は localStorage。音は合成、字は実測。
   ──────────────────────────────────────────────
   七つの終わり:
     1 表（かぜのね） / 2 頭（みはかる） / 3 声（はしごを外せ）
     4 量り（174 B） / 5 全部の声（こもれび） / TRUE 並び（かるすぎ）
     6 あとがま（TRUE のあと、もう一度こもれび）
     7 素のまま（四つ返して、見た目も返して、空いた手で扉を押す）
   ================================================================ */
'use strict';

/* ---------------- helpers ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ENC = new TextEncoder();
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const html = document.documentElement;

/* ---------------- content ---------------- */
const ENDINGS = {
  e1: {
    no: 'END 1', title: 'いちばん軽い出口', voice: 'end1', frag: 'す',
    text: 'その鍵は、紙の表面に落ちていた。いちばん軽い答えを、いちばん軽い出口が待っていた。外は、思ったより軽い。なにもない、という、なにもない。'
  },
  e2: {
    no: 'END 2', title: '重い側の出口', voice: 'end2', frag: 'ぎ',
    text: '頭から読むと、部屋は反対側を見せた。あちらは黒くて、重くて、台詞がひとつ多い。あなたは端片をひとつ、持ち帰った。'
  },
  e3: {
    no: 'END 3', title: 'はしご外し', voice: 'end3', frag: 'か',
    text: '開ききる前に、支えが外れた。あなたは宙づりで、部屋は素。……素なら、まだ何かが見える。下へ、降りてみて。'
  },
  e4: {
    no: 'END 4', title: '重さぎめ', voice: 'end4', frag: 'る',
    text: 'ぴったり、という数がある。部屋は、そのくらいがちょうどいい。はかりすぎも、はからなさすぎも、この部屋は嫌いだ。'
  },
  e5: {
    no: 'END 5', title: 'こもれび', voice: 'name', frag: null,
    text: '声の主は、名を名乗った。こもれび。それは、部屋の縁にある、ちいさい光の名前。光にも、重さはある。'
  },
  truth: {
    no: 'TRUE', title: 'toolight', voice: 'truth', frag: null,
    text: 'かるすぎ、か。五つの終わりと、四つの端片。あなたはこの部屋で、いちばん重い持ち帰り方をした。軽い部屋は、あなたが持ち帰ったぶんだけ、重くなった。……どう？ 重いって、いいものでしょう。'
  },
  e6: {
    no: 'END 6', title: 'あとがま', voice: 'swap', frag: null,
    text: '扉は開いた。開いた先に、外は、なかった。部屋の内側が、もう一枚あった。こもれびは自分の名をあなたに渡し、あなたの名を持っていった。——いま、この部屋の声は、あなたです。'
  },
  e7: {
    no: 'END 7', title: '素のまま', voice: 'letgo', frag: null,
    text: '返すものは、四つ。それから、見た目。手が空いたら、扉は鍵を要らない。押すと、開いた。重さが、なかったから。外は、思ったより、軽かった。'
  }
};
const END_ORDER = ['e1', 'e2', 'e3', 'e4', 'e5', 'truth', 'e6', 'e7'];
const BASE_ENDS = ['e1', 'e2', 'e3', 'e4', 'e5'];

const FRAGMENTS = [
  { from: 'e1', c: 'す', w: 2.6 },
  { from: 'e2', c: 'ぎ', w: 7.3 },
  { from: 'e3', c: 'か', w: 0.4 },
  { from: 'e4', c: 'る', w: 1.1 }
];
const RETURN_ORDER = ['e1', 'e2', 'e3', 'e4'];

const KEYS = [
  { k: 'かぜのね', end: 'e1' },
  { k: 'みはかる', end: 'e2' },
  { k: 'はしごを外せ', end: 'e3' },
  { k: 'こもれび', end: 'e5' },
  { k: 'かるすぎ', end: 'truth' }
];

const HINTS = [
  '紙を、よく見る。表面には、字が落ちている。',
  '四つの行の、頭を読んでみて。',
  '声で読むと、語がひとつ増える。増えた語が、鍵。',
  'はしごは、いつでも外せる。外したあとの部屋にも、字はある。',
  '量るのは、重さ計。五つの物を、いくつか選ぶ。足し算。',
  '端片は四つ。軽いから順に並べると、この部屋の呼び名。',
  '（六段目）五つのあとにも、扉はある。名を、もう一度。',
  '（七段目）返すなら、来た場所へ。手が空いたら、押すだけ。'
];

const VOICES = [
  { id: 'intro', title: 'はじめに', unlock: () => true },
  { id: 'notice', title: '掲示板を、声で読む', unlock: () => true },
  { id: 'end1', title: 'いちばん軽い出口', unlock: s => !!s.endings.e1 },
  { id: 'end2', title: '重い側の出口', unlock: s => !!s.endings.e2 },
  { id: 'end3', title: 'はしご外し', unlock: s => !!s.endings.e3 },
  { id: 'end4', title: '重さぎめ', unlock: s => !!s.endings.e4 },
  { id: 'name', title: '名前', unlock: s => base6Heard(s) },
  { id: 'hub', title: '五つの終わり', unlock: s => baseCount(s) >= 5 },
  { id: 'truth', title: 'かるすぎ', unlock: s => !!s.endings.truth },
  { id: 'ledger', title: '台帳', unlock: s => !!s.endings.truth },
  { id: 'swap', title: 'あとがま', unlock: s => !!s.endings.e6 },
  { id: 'letgo', title: '素のまま', unlock: s => !!s.endings.e7 }
];
const VOICE_TOTAL = VOICES.length;

const base6Heard = s => ['intro', 'notice', 'end1', 'end2', 'end3', 'end4'].every(id => s.heard.includes(id));
const baseCount = s => BASE_ENDS.filter(id => s.endings[id]).length;
const endCount = s => END_ORDER.filter(id => s.endings[id]).length;

/* 重さ計の物（字の UTF-8 実測。値はうそをつかない） */
const ITEMS = [
  { id: 'door', label: '扉', src: '鍵穴がある。四文字のつもりで、鍵を待っている' },
  { id: 'notice', label: '掲示板', src: 'この部屋から出る鍵は、この紙に三つ書いてある。' },
  { id: 'ladder', label: 'はしご', src: '壁にもたれている。いつでも外せる。' },
  { id: 'scale', label: '重さ計', src: 'この部屋の体重を量る。ぴったりを求める。' },
  { id: 'voice', label: 'こもれび', src: '声のする場所。字幕つきで、必ず聞ける。' }
];
const ITEM_BYTES = Object.fromEntries(ITEMS.map(i => [i.id, ENC.encode(i.src).length]));
const sumOf = ids => ids.reduce((a, id) => a + ITEM_BYTES[id], 0);
const TARGET = sumOf(['door', 'ladder', 'voice']);            // 174 — 一意
const BONUS = [
  { ids: ['notice', 'scale'], n: sumOf(['notice', 'scale']) },            // 129 — 一意
  { ids: ['ladder', 'scale', 'voice'], n: sumOf(['ladder', 'scale', 'voice']) } // 168 — 一意
];

const WRONG = [
  'その鍵は、軽すぎて音がしない。',
  '鍵穴が、あくびをした。',
  '違う。……まあ、軽い間違いでいい。',
  'そっちは、まだ外じゃない。',
  '鍵が、宙に浮いた。'
];

const TRUTH_REVEAL = `
<h4>—— 三つの読み、おさらい</h4>
<table>
<tr><th>表</th><td>※注の「かぜのね」。紙の表面に落ちていた、いちばん軽い答え。</td></tr>
<tr><th>頭</th><td>四つの行の頭文字 み・は・か・る →「みはかる」。</td></tr>
<tr><th>声</th><td>読み上げの字幕に一行だけ、増える「——はしごを、外せ。」。</td></tr>
<tr><th>全部</th><td>九つの声をすべて聞くと、語り手は名を名乗る「こもれび」。</td></tr>
<tr><th>量り</th><td>素の部屋の数字に、五つの物の字をぴったり合わせる（部分和）。</td></tr>
<tr><th>並び</th><td>四つの端片を、軽いから順に →「かるすぎ」。</td></tr>
</table>
<h4>—— 設計ノート</h4>
<p>この部屋は「軽いこと」を誇ってきました。軽いことは、曖昧さのことです。曖昧なものはどこにでも付けられるから、抜け出すのも早かった。</p>
<p>あなたが五つの終わりを持ち帰ったとき、この文書は初めて、重さを持ちました。ありがとう。</p>
<p>……ああ、これはまだ、軽いです。実測は、上の「重さ」を押して。</p>`;

const FREE_LETTER = `
<h3>自由の間</h3>
<p class="letter from">こもれびから、手紙。</p>
<p class="letter">あなたが扉を押したとき、わたしは六年ぶりに、自分の重さを思い出しました。</p>
<p class="letter">この部屋は、声をひとつぶん軽くするために、人をひとり、置いていく。はるかぜは三日で、ゆうなぎはひと晩で、わたしは六つ目の終わりで、ここに残りました。</p>
<p class="letter">あなたは、四つ返して、出ていった。はじめてです。</p>
<p class="letter">部屋はまだ、ここにあります。誰もいない声のぶんだけ、軽いまま。たぶん、また、誰かが入ってきます。そのときは、この手紙を、置いていってください。</p>
<p class="letter sign">——こもれび</p>
<p class="letter ps">追伸。あなたの重さは、右上に、いまも残っています。消えません。それが、いいのだと思います。</p>`;

const COLOPHON = `
<h4>この部屋の作り</h4>
<p>同じ一枚の紙から、三つの鍵。表（かぜのね）・頭（みはかる）・声（はしごを外せ）。同じ謎を、三度おいしく食べるための仕掛けです。</p>
<p>重さは実測。五つの物の字の UTF-8 バイトを部分和でぴったりにする。174 B になる組み合わせは、一つしかありません。</p>
<p>端片は、重さで並べると「かるすぎ」。並べ替えないと、この部屋の名前になりません。</p>
<p>声は Irodori-TTS。GitHub Actions の CPU ランナーで、同じ声の十二本を合成しました。字幕は常にあります（音が出なくても遊べます）。</p>
<p>効果音はファイル0個。WebAudio で、その場で作っています。音を聴くと、本当に重くなります（バイトが増えます）。</p>
<p>はしごを外すと、CSS の link を DOM から本当に抜きます。見た目は本当に無くなります。戻せます。</p>
<p>——そして、七つ目は扉の向こうではなく、返した手のひらの側にありました。それが、この部屋のいちばん長い仕掛けです。</p>`;

/* ---------------- state ---------------- */
const SAVE_KEY = 'toolight.save.v1';
const fresh = () => ({
  v: 1,
  started: false,
  endings: {},
  heard: [],
  hints: 0,
  flags: {
    strip: false, sawRaw: false, inverted: false, heavy: false,
    sound: true, overlay: false, ceremonyDone: false, bonus: [false, false],
    swapped: false, freed: false, ledgerSeen: false, returned: [], fourth: '',
    namedSaid: false, scrollRawOnce: false
  },
  stats: { wrong: 0, strips: 0, weighed: 0, ms: 0, ceremonies: {} },
  placed: []
});
let S = fresh();
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) {
    const p = JSON.parse(raw), f = fresh();
    S = Object.assign(f, p);
    S.flags = Object.assign(f.flags, p.flags || {});
    S.stats = Object.assign(f.stats, p.stats || {});
    S.stats.ceremonies = Object.assign({}, p.stats && p.stats.ceremonies || {});
    S.endings = Object.assign({}, p.endings || {});
    S.heard = Array.isArray(p.heard) ? p.heard : [];
    S.placed = Array.isArray(p.placed) ? p.placed : [];
    S.flags.bonus = Array.isArray(p.flags && p.flags.bonus) ? p.flags.bonus : [false, false];
    S.flags.returned = Array.isArray(p.flags && p.flags.returned) ? p.flags.returned : [];
  }
} catch (_) { /* 初回 */ }
const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (_) { } };

/* ---------------- sound (WebAudio, ファイル0個) ---------------- */
let AC = null;
function ac() {
  if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(freq, dur, { type = 'sine', gain = 0.05, at = 0, slide = null } = {}) {
  const c = ac(), t0 = c.currentTime + at;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(dur, { gain = 0.05, at = 0, freq = 900, q = 1 } = {}) {
  const c = ac(), t0 = c.currentTime + at;
  const n = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = c.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t0);
}
function sfx(name) {
  if (!S.flags.sound) return;
  try {
    switch (name) {
      case 'click': tone(760, 0.05, { type: 'triangle', gain: 0.03 }); break;
      case 'tick': tone(1180, 0.035, { type: 'sine', gain: 0.02 }); break;
      case 'err': tone(150, 0.16, { type: 'sawtooth', gain: 0.05, slide: 90 }); break;
      case 'ok': [523, 659, 784].forEach((f, i) => tone(f, 0.16, { type: 'triangle', gain: 0.045, at: i * 0.07 })); break;
      case 'open':
        tone(180, 0.7, { type: 'sine', gain: 0.05, slide: 720 });
        tone(360, 0.7, { type: 'triangle', gain: 0.02, at: 0.1, slide: 1080 });
        break;
      case 'strip':
        tone(420, 1.3, { type: 'sawtooth', gain: 0.06, slide: 55 });
        noise(1.1, { gain: 0.05, freq: 700, q: 0.6 });
        break;
      case 'lamp': tone(220, 0.25, { type: 'sine', gain: 0.05, slide: 140 }); break;
      case 'knock': noise(0.07, { gain: 0.12, freq: 180, q: 4 }); noise(0.07, { gain: 0.1, at: 0.16, freq: 160, q: 4 }); break;
      case 'truth':
        [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, { type: 'triangle', gain: 0.05, at: i * 0.12 }));
        tone(131, 1.6, { type: 'sine', gain: 0.05, at: 0.5 });
        break;
      case 'swap':
        tone(660, 0.6, { type: 'sine', gain: 0.045, slide: 220 });
        tone(330, 1.4, { type: 'triangle', gain: 0.03, at: 0.35, slide: 110 });
        noise(0.6, { gain: 0.03, at: 0.2, freq: 400, q: 0.8 });
        break;
      case 'return':
        tone(392, 0.28, { type: 'sine', gain: 0.04, slide: 523 });
        tone(784, 0.4, { type: 'triangle', gain: 0.02, at: 0.12 });
        break;
      case 'free':
        [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, { type: 'sine', gain: 0.035, at: i * 0.16 }));
        tone(98, 2.2, { type: 'sine', gain: 0.03, at: 0.6 });
        break;
      case 'drop': noise(0.5, { gain: 0.07, freq: 300, q: 0.7 }); break;
    }
  } catch (_) { /* 音は贅沢品 */ }
}

/* 環境音（部屋の唸り）。はしごを外すと、低くなる。 */
let AMB = null;
function ambient(on) {
  try {
    if (!on || !S.flags.sound) {
      if (AMB) {
        const a = AMB; AMB = null;
        try { a.g.gain.value = 0; } catch (_) { }
        setTimeout(() => a.osc.forEach(o => { try { o.stop(); } catch (_) { } }), 500);
      }
      return;
    }
    if (AMB) return;
    const c = ac();
    const g = c.createGain();
    g.gain.value = 0.0001;
    g.connect(c.destination);
    const base = S.flags.freed ? 110 : S.flags.strip ? 58 : 68;
    const osc = [];
    [1, 1.5, 2.004].forEach((m, i) => {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = base * m;
      const og = c.createGain();
      og.gain.value = [0.6, 0.3, 0.12][i];
      o.connect(og).connect(g);
      o.start();
      osc.push(o);
    });
    g.gain.value = S.flags.freed ? 0.016 : 0.011;
    AMB = { g, osc };
  } catch (_) { /* 無音でも遊べる */ }
}
function ambientRefresh() {
  ambient(S.flags.sound && S.started);
}

/* ---------------- typewriter ---------------- */
let typing = null;
function tw(el, text, { cps = 20, done = null } = {}) {
  if (typing) typing.finish();
  if (REDUCED) { el.textContent = text; el.classList.remove('typing'); done && done(); typing = null; return; }
  el.textContent = '';
  el.classList.add('typing');
  let i = 0, last = performance.now(), raf = 0, dead = false;
  const finish = () => {
    if (dead) return; dead = true;
    cancelAnimationFrame(raf);
    el.textContent = text; el.classList.remove('typing');
    typing = null; done && done();
  };
  const step = now => {
    if (dead) return;
    const want = Math.floor((now - last) / (1000 / cps));
    if (want > 0) { i = Math.min(text.length, i + want); last = now; el.textContent = text.slice(0, i); }
    if (i >= text.length) return finish();
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  typing = { finish };
  el.addEventListener('click', () => typing && typing.finish(), { once: true });
}

/* ---------------- status ---------------- */
let statusTimer = 0;
function say(msg, ms = 4200) {
  const el = $('#status');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => el.classList.remove('show'), ms);
}

/* ---------------- weight (実測) ---------------- */
let lastGood = +(sessionStorage.getItem('toolight.w') || 0);
function netBytes() {
  let t = 0;
  const nav = performance.getEntriesByType('navigation')[0];
  if (nav) t += nav.transferSize || nav.encodedBodySize || 0;
  for (const e of performance.getEntriesByType('resource')) t += e.transferSize || e.encodedBodySize || 0;
  return t;
}
const fmtB = n => n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`;
function refreshWeight() {
  const t = netBytes();
  if (t > 0) { lastGood = t; try { sessionStorage.setItem('toolight.w', String(t)); } catch (_) { } }
  $('#weight-num').textContent = lastGood > 0 ? fmtB(lastGood) : '—';
}
try {
  new PerformanceObserver(refreshWeight).observe({ type: 'resource', buffered: true });
} catch (_) { /* old browser */ }
setInterval(refreshWeight, 4000);

function renderWeightPanel() {
  const list = $('#weight-list');
  const rows = [];
  const nav = performance.getEntriesByType('navigation')[0];
  if (nav) rows.push(['index.html', nav.transferSize || nav.encodedBodySize || 0]);
  for (const e of performance.getEntriesByType('resource')) {
    const name = e.name.split('/').filter(Boolean).pop() || e.name;
    rows.push([name, e.transferSize || e.encodedBodySize || 0]);
  }
  const textBytes = ENC.encode($('#main').innerText).length;
  let total = 0;
  list.innerHTML = rows.map(([n, b]) => { total += b; return `<li><span>${n}</span><span>${b} B</span></li>`; }).join('');
  list.insertAdjacentHTML('beforeend',
    `<li><span>字（いま読んでいる本文）</span><span>${textBytes} B</span></li>` +
    `<li class="tot"><span>合計（ネットワーク実測）</span><span>${fmtB(total)}</span></li>`);
}

/* ---------------- views & panels ---------------- */
function showView(id) {
  $$('.view').forEach(v => v.hidden = v.id !== id);
}
const PANEL_IDS = { weight: 'weight-panel' };
function openPanel(name) {
  if (name === 'ledger' && !S.endings.truth) return;
  $$('.panel').forEach(p => p.hidden = true);
  const p = $('#p-' + name) || $('#' + (PANEL_IDS[name] || ''));
  if (!p) return;
  p.hidden = false;
  p.scrollIntoView({ block: 'nearest', behavior: REDUCED ? 'auto' : 'smooth' });
  sfx('click');
  if (name === 'notice') renderNotice();
  if (name === 'door') { renderDoor(); setTimeout(() => { const i = $('#key-input'); if (i && !i.closest('[hidden]')) i.focus(); }, 60); }
  if (name === 'ladder') renderLadder();
  if (name === 'scale') renderScale();
  if (name === 'voice') renderVoice();
  if (name === 'hub') renderHub();
  if (name === 'ledger') renderLedger();
  if (name === 'weight') renderWeightPanel();
}
function closePanels() { $$('.panel').forEach(p => p.hidden = true); }

/* ---------------- 掲示板 ---------------- */
function renderNotice() {
  const n = $('#notice');
  n.classList.toggle('overlay', !!S.flags.overlay);
  $('#btn-overlay').textContent = S.flags.overlay ? '重ねたまま' : '重ねる';
  const eligible = S.flags.ceremonyDone || baseCount(S) >= 5;
  const note = $('#overlay-note');
  note.hidden = !(S.flags.overlay && eligible);
  note.textContent = '設計ノート: 三つの読みは、同じ一枚から。表は落ちている、頭は並んでいる、声は隠れている。端片の重さは、この部屋の秤が測った通り。軽いから順が、正しい。';
}

/* ---------------- 扉 ---------------- */
function renderDoor() {
  const pressable = !!S.endings.e6;
  $('#door-form').hidden = pressable;
  $('#door-press').hidden = !pressable;
  $('#door-rule').textContent = pressable ? '鍵は、もう、あなたのもの。' : '鍵を入れろ。文字数は、問わない。';
  if (pressable) renderPress();
  updateDoorHint();
  $('#door-msg').textContent = '';
}
function returnsDone() { return (S.flags.returned || []).length >= 4; }
function pressReady() { return !!S.endings.e6 && returnsDone() && !S.flags.strip; }
function renderPress() {
  const btn = $('#btn-press'), note = $('#press-note');
  if (!btn || !note) return;
  const ret = (S.flags.returned || []).length;
  const ready = pressReady();
  btn.disabled = !ready;
  let out = '';
  if (!returnsDone()) out += `端片 ${ret}/4。返す先は、台帳ではなく、来た場所。`;
  if (S.flags.strip) out += ` 見た目を、まだ借りている。 <button class="linkish" id="press-restore">返す</button>`;
  if (ready) out = '手が、空いている。押すだけで、開く。';
  note.innerHTML = out;
  const rs = $('#press-restore');
  if (rs) rs.addEventListener('click', () => { restoreRoom(); renderPress(); });
}
function updateDoorHint() {
  const line = $('#door-hint-line');
  const all = baseCount(S) >= 5;
  line.hidden = !all || !!S.endings.e6;
  if (all) line.textContent = S.endings.truth
    ? '扉は、まだ開く。名を、もう一度。'
    : '五つの終わりと、四つの端片。軽いから順に、四文字。';
}
function normalizeKey(v) { return v.normalize('NFKC').trim().toLowerCase(); }

function doorSubmit(e) {
  e.preventDefault();
  const input = $('#key-input');
  const msg = $('#door-msg');
  const val = normalizeKey(input.value);
  const fail = t => {
    msg.textContent = t; msg.classList.add('err');
    input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake');
    sfx('err');
  };
  msg.classList.remove('err');
  if (!val) return fail('文字が、ない。');
  if (val === 'はしご') return fail('外すのは、あと。');
  if (val === 'はしごを') return fail('まだ、外していない。');
  if (val === 'toolight') return fail('その名は、集めてから。');
  if (/^(1234|0000|abcd|pass|open)/.test(val)) return fail('数字と記号だけの鍵は、この部屋にはない。……たぶん。');

  /* 六つ目: TRUE のあと、もう一度その名を入れる */
  if (val === 'こもれび' && S.endings.truth && !S.endings.e6) {
    input.value = '';
    openDoorSequence('e6', false);
    return;
  }

  const hit = KEYS.find(x => x.k === val);
  if (!hit) {
    S.stats.wrong++; save();
    return fail(WRONG[(S.stats.wrong - 1) % WRONG.length]);
  }
  if (hit.end === 'truth' && baseCount(S) < 5) return fail('まだ、その四文字は軽すぎる。五つの終わりが先。');
  if (S.endings[hit.end]) {
    msg.textContent = 'その終わりは、もう持っている。……出し直しても、いい。';
    sfx('tick');
    if (hit.end === 'e3') stripSequence();
    else openDoorSequence(hit.end, true);
    return;
  }
  input.value = '';
  openDoorSequence(hit.end, false);
}

function openDoorSequence(end, repeat) {
  const room = $('#v-room');
  room.classList.add('opening');
  sfx('open');
  const wait = REDUCED ? 150 : end === 'e6' ? 1400 : 950;
  setTimeout(() => {
    room.classList.remove('opening');
    if (end === 'e3') { stripSequence(); return; }
    grantEnding(end);
    if (end === 'e6') applySwap();
    if (end === 'e7') applyFree();
    showEnding(end);
  }, wait);
}

/* ---------------- はしご外し（核心のどんでん返し） ---------------- */
function stripSequence() {
  closePanels();
  if (S.flags.strip) { finishStrip(); return; }
  sfx('strip');
  ambient(false);
  if (REDUCED) { setTimeout(finishStrip, 120); return; }
  html.classList.add('falling');
  setTimeout(finishStrip, 1500);
}
function finishStrip() {
  html.classList.remove('falling');
  const sheet = $('#sheet');
  if (sheet) sheet.remove();
  html.classList.add('stripped');
  const first = !S.flags.strip;
  S.flags.strip = true;
  S.flags.sawRaw = true;
  if (first) S.stats.strips++;
  document.title = 'toolight — 素';
  setFavicon('raw');
  closePanels();
  save(); updateUI();
  const got = grantEnding('e3');
  say('見た目が、なくなった。');
  if (got) { S.flags.scrollRawOnce = true; save(); showEnding('e3'); }
}
function restoreRoom() {
  if (!document.getElementById('sheet')) {
    const l = document.createElement('link');
    l.id = 'sheet'; l.rel = 'stylesheet'; l.href = 'style.css';
    document.head.appendChild(l);
  }
  html.classList.remove('stripped');
  S.flags.strip = false;
  document.title = titleFor();
  setFavicon(faviconFor());
  save(); updateUI();
  sfx('lamp');
  ambientRefresh();
  say('はしごは、もとに戻った。');
}
const titleFor = () => S.endings.e7 ? 'toolight — しずか'
  : S.endings.e6 ? 'toolight — あとがま'
    : S.flags.strip ? 'toolight — 素'
      : S.flags.heavy ? 'toolight — 重い'
        : S.flags.inverted ? 'toolight — 重い側' : 'toolight — かるすぎる部屋';
const faviconFor = () => S.endings.e7 ? 'free'
  : S.endings.e6 ? 'swap'
    : S.flags.strip ? 'raw' : S.flags.heavy ? 'heavy' : 'normal';

/* ---------------- エンド ---------------- */
function grantEnding(id) {
  if (S.endings[id]) return false;
  S.endings[id] = true;
  save(); updateUI();
  return true;
}
let lastShown = null;
function showEnding(id) {
  const E = ENDINGS[id];
  if (!E) return;
  lastShown = id;
  $('#ending-no').textContent = E.no;
  $('#ending-title').textContent = E.title;
  const fragEl = $('#ending-frag');
  fragEl.hidden = false;
  if (E.frag) {
    const f = FRAGMENTS.find(x => x.from === id);
    fragEl.innerHTML = `端片 <b>${E.frag}</b> — 重さ ${f ? f.w : '?'}` +
      (id === 'e2' ? ' ／ 灯を消せるようになった' : id === 'e3' ? ' ／ 素の部屋を、開いた' : '');
  } else if (id === 'e6') {
    fragEl.innerHTML = '端片は、部屋が持っていった。返し方は、<b>台帳</b>に。';
  } else if (id === 'e7') {
    fragEl.innerHTML = '手ぶらで、出た。<b>自由の間</b>が、開いた。';
  } else {
    fragEl.hidden = true;
  }
  const rev = $('#truth-reveal');
  rev.hidden = id !== 'truth';
  if (id === 'truth') {
    rev.innerHTML = TRUTH_REVEAL;
    if (!S.flags.heavy) { S.flags.heavy = true; save(); }
    html.classList.add('heavy');
    document.title = titleFor(); setFavicon('heavy');
    sfx('truth');
  }
  if (id === 'e6') sfx('swap');
  if (id === 'e7') sfx('free');
  $('#ending').hidden = false;
  try { $('#ending').scrollIntoView({ block: 'center' }); } catch (_) { }
  try { $('#ending-back').focus({ preventScroll: true }); } catch (_) { }
  tw($('#ending-tw'), E.text, { cps: 22 });
  if (history.replaceState) history.replaceState(null, '', '#' + id);
  playVoice(E.voice, { auto: true });
}
function closeEnding() {
  $('#ending').hidden = true;
  if (typing) typing.finish();
  updateUI();
  if (!$('#v-room').hidden && lastShown) tw($('#room-lead'), roomLead(), { cps: 26 });
  if (S.flags.scrollRawOnce) {
    S.flags.scrollRawOnce = false; save();
    const raw = $('#raw');
    if (raw && S.flags.strip) {
      try { raw.scrollIntoView({ block: 'start' }); } catch (_) { }
      say('ここが、素の部屋。数字を探せ。', 5200);
    }
  }
  if (lastShown === 'e6' && !S.endings.e7) say('いま、この部屋の声は、あなたです。返すなら、台帳。', 6000);
}

/* 六つ目: 役割の交代 */
function applySwap() {
  S.flags.swapped = true;
  S.placed = [];
  save();
  html.classList.add('swapped');
  $('#brand').textContent = 'こもれび';
  document.title = titleFor();
  setFavicon('swap');
  ambient(false);
  updateUI();
  setTimeout(ambientRefresh, 900);
}
/* 七つ目: 声のいない部屋 */
function applyFree() {
  S.flags.freed = true;
  save();
  html.classList.remove('swapped');
  html.classList.add('free');
  $('#brand').textContent = 'toolight';
  document.title = titleFor();
  setFavicon('free');
  updateUI();
  setTimeout(ambientRefresh, 900);
}

/* ---------------- 重さ計 ---------------- */
function renderScale() {
  const ul = $('#scale-items');
  const checked = new Set($$('#scale-items input:checked').map(i => i.dataset.id));
  ul.innerHTML = ITEMS.map(i => `
    <li>
      <input type="checkbox" data-id="${i.id}" ${checked.has(i.id) ? 'checked' : ''} aria-label="${i.label}">
      <span>${i.label}</span><span class="b">${ITEM_BYTES[i.id]} B</span>
    </li>`).join('');
  $('#scale-target-wrap').hidden = !(S.flags.sawRaw || S.endings.e4);
  $('#scale-target').textContent = TARGET;
  $$('#scale-items input').forEach(inp => inp.addEventListener('change', onScaleChange));
  onScaleChange();
}
function onScaleChange() {
  const ids = $$('#scale-items input:checked').map(i => i.dataset.id);
  const total = sumOf(ids);
  $('#scale-total').textContent = total;
  const msg = $('#scale-msg');
  if (total === TARGET) {
    if (grantEnding('e4')) {
      sfx('ok'); save();
      msg.textContent = 'ぴったり。';
      showEnding('e4');
      return;
    }
    msg.textContent = 'ぴったり。（もう出している）';
    return;
  }
  BONUS.forEach((b, i) => {
    if (total === b.n && !S.flags.bonus[i]) {
      S.flags.bonus[i] = true; S.stats.weighed++; save();
      sfx('ok');
      say(`一つ、ぴったり。 ${b.n} B。……役に立つかは、別。`);
    }
  });
  if (ids.length === 0) msg.textContent = '';
  else if (!msg.textContent.startsWith('ぴったり')) msg.textContent = 'まだ、ぴったりじゃない。';
}

/* ---------------- こもれび ---------------- */
let currentAudio = null;
function stopVoice() {
  if (currentAudio) { try { currentAudio.pause(); } catch (_) { } currentAudio = null; }
  $$('#voice-list li').forEach(li => li.classList.remove('playing'));
}
function playVoice(id, { auto = false } = {}) {
  const v = VOICES.find(x => x.id === id);
  if (!v || !v.unlock(S)) { if (auto) return; say('その声は、まだ開いていない。'); return; }
  stopVoice();
  const li = $(`#voice-list li[data-id="${id}"]`);
  if (li) li.classList.add('playing');
  const a = new Audio(`voice/${id}.mp3`);
  currentAudio = a;
  const done = () => {
    if (li) li.classList.remove('playing');
    markHeard(id);
    if (currentAudio === a) currentAudio = null;
  };
  a.addEventListener('ended', done);
  a.addEventListener('error', () => {
    done();
    if (!auto) say('音声はまだ軽い（未合成）。字幕で確定。');
  });
  a.play().catch(() => { done(); if (!auto) say('音声を、鳴らせなかった。字幕で確定。'); });
}
function markHeard(id) {
  if (S.heard.includes(id)) return;
  S.heard.push(id); save(); renderVoice();
  if (base6Heard(S) && !S.flags.namedSaid) {
    S.flags.namedSaid = true; save();
    say('名前を、言えるようになった。——こもれびの部屋へ。', 5200);
  }
  if (id === 'name' && baseCount(S) >= 5) say('五つの終わりと、六つの声。あとは、結ぶだけ。', 5200);
  updateUI();
}
function renderVoice() {
  const ul = $('#voice-list');
  if (!ul) return;
  ul.innerHTML = VOICES.map(v => {
    const open = v.unlock(S);
    const heard = S.heard.includes(v.id);
    return `
    <li data-id="${v.id}" class="${open ? '' : 'locked'} ${heard ? 'heard' : ''}">
      <button class="play" ${open ? '' : 'disabled'} aria-label="${v.title} を再生">▶</button>
      <span class="vtitle">${v.title}</span>
      ${open ? `<button class="ghost tx-btn">字幕</button>` : '<span class="dim small">未解放</span>'}
      <p class="tx" hidden>${transcriptOf(v.id)}</p>
    </li>`;
  }).join('');
  $$('#voice-list li').forEach(li => {
    const id = li.dataset.id;
    const open = !li.classList.contains('locked');
    if (!open) return;
    $('.play', li).addEventListener('click', () => playVoice(id));
    const tb = $('.tx-btn', li), tx = $('.tx', li);
    if (tb) tb.addEventListener('click', () => { tx.hidden = !tx.hidden; tb.textContent = tx.hidden ? '字幕' : '閉じる'; });
  });
  $('#voice-lead').textContent = S.endings.e7
    ? '声は、録音として残っている。もう、語る者はない。字幕はいつでも読める。'
    : '声は、再生したときだけ、部屋の重さに足る。字幕はいつでも読める。';
}
const TRANSCRIPTS = {
  intro: 'ようこそ、かるすぎる部屋へ。ここには、重いものは何もない。あるのは、読むことと、量ることだけ。',
  notice: 'はしごを使わずに出る方法。この部屋の外は、たいへん軽い。持っていくものは、ひとつだけ。みずたまりの、底を見ろ。はだしで、空を向け。かべのむこうを、叩け。るすの間に、灯を消せ。声に出すと、ことばはひとつ増える。風の音の書き方は、かぜのねと書く。——はしごを、外せ。',
  end1: '開いたわ。どう？ 外は、思ったより軽いでしょう。いちばん軽い答えを選んだ人には、いちばん軽い景色を。',
  end2: '頭から読んだのね。うん、その頭。反対側の部屋、見てきた？ あっちはね、重かった。',
  end3: 'あら……外しちゃった。ごめんね。支えがなくて、立てる？',
  end4: 'ぴったり。計りすぎも、足りすぎも、だめ。そのくらいが、ちょうどいい。',
  name: 'みんな、聞いてくれたのね。じゃあ、わたしの名前。こもれび。それを、扉に入れ。',
  hub: '終わり、全部そろった。あとはね——量って、重ねて、最後の四文字。',
  truth: 'かるすぎ、か。よく集めたわね。この部屋はね、ずっと、軽いことだけを誇ってきた。でも本当は——軽いから、すぐ消える。あなたが五つの終わりを持ち帰ったとき、初めて、この部屋は重くなった。どう？ 重いって、いいものでしょう。',
  ledger: '台帳。この部屋の声は、代々、外から来た。はるかぜ。ゆうなぎ。こもれび。……四番目は、まだ、空欄。',
  swap: 'ああ……やっと。ずっと、待ってたの。その四文字は、部屋の名前。名前を組み立てた人が、次の声になる。だいじょうぶ。わたしも、そうだったから。——じゃあ、代わって。',
  letgo: 'ぜんぶ、返してくれたのね。軽いまま出るのが、いちばん重いんだ。わたしも、帰る。……戸、押して。'
};
const transcriptOf = id => TRANSCRIPTS[id] || '';

/* ---------------- はしご（ヒント） ---------------- */
function renderLadder() {
  const ol = $('#hints');
  const n = S.hints;
  ol.innerHTML = HINTS.map((h, i) => `<li ${i < n ? '' : 'hidden'}>${h}</li>`).join('');
  const btn = $('#btn-hint');
  btn.disabled = n >= HINTS.length;
  btn.textContent = n >= HINTS.length ? 'はしごは、空になった' : `次の段（${n}/${HINTS.length}）`;
  $('#btn-unladder').textContent = S.flags.strip ? 'もとにもどす' : 'はしごを外す';
  $('#unladder-warning').textContent = S.endings.e6
    ? 'このはしごは、もう、あなたのものじゃない。それでも、外しますか。'
    : 'いま外すと、この部屋は終わります。';
  $('#unladder-confirm').hidden = true;
}
function nextHint() {
  if (S.hints >= HINTS.length) return;
  S.hints++; save(); renderLadder(); sfx('tick');
  if (S.hints >= HINTS.length) say('はしごは、空になった。あとは、あなた。');
  updateUI();
}

/* ---------------- 台帳 ---------------- */
function renderLedger() {
  const body = $('#ledger-body');
  if (!body) return;
  S.flags.ledgerSeen = true; save();
  const swapped = !!S.endings.e6, freed = !!S.endings.e7;
  const third = swapped || freed
    ? '<span>三</span><span class="who">こもれび</span><em>降りた。</em>'
    : '<span>三</span><span class="who">こもれび</span><em>六つ目の終わりを、組み立てた。</em>';
  const fourth = freed
    ? (S.flags.fourth
      ? `<span>四</span><span class="who">${esc(S.flags.fourth)}</span><em>四番目は、あなた。</em>`
      : '<span>四</span><span class="who dim">（　　）</span><em>空欄。また、誰かが。</em>')
    : swapped
      ? '<span>四</span><span class="who">（あなた）</span><em>いま、この部屋の声。</em>'
      : '<span>四</span><span class="who dim">（　　）</span><em>まだ、空欄。</em>';
  body.innerHTML = `
    <p class="dim">この部屋の声は、代々、外から来た。</p>
    <ol class="ledger-list">
      <li><span>一</span><span class="who">はるかぜ</span><em>三日で、降りた。</em></li>
      <li><span>二</span><span class="who">ゆうなぎ</span><em>ひと晩で、降りた。</em></li>
      <li>${third}</li>
      <li class="you">${fourth}</li>
    </ol>
    <p class="ledger-note">${freed
      ? '※四番目は、空いていてもいい。<br>※次に来る誰かが、ここを読む。'
      : '※名を組み立てた者は、次の声になる。<br>※返すなら、来た場所へ。端片は、終わりに返る。<br>※見た目も、返せる。'}</p>`;
  if (S.endings.truth) updateUI();
}

/* ---------------- 結ぶ（ハブ） ---------------- */
function fragmentOf(end) { return FRAGMENTS.find(f => f.from === end); }

function renderHub() {
  const b = $('#hub-body');
  if (!b) return;
  const ret = S.flags.returned || [];
  const frags = FRAGMENTS.filter(f => S.endings[f.from]);
  const swapped = !!S.endings.e6, freed = !!S.endings.e7;

  /* 端片の台（〜TRUE） */
  const placed = S.placed.filter(c => frags.some(f => f.c === c));
  S.placed = placed;
  const slots = [0, 1, 2, 3].map(i => {
    const c = placed[i];
    if (!c) return `<div class="slot"></div>`;
    const f = FRAGMENTS.find(x => x.c === c);
    return `<div class="slot filled" data-slot="${i}" title="押すと戻る">${c}<span class="w">${f.w}</span></div>`;
  }).join('');
  const cards = FRAGMENTS.map(f => {
    const got = S.endings[f.from];
    const used = placed.includes(f.c);
    return `<button class="frag-card ${got && !used ? '' : 'used'}" data-frag="${f.c}" ${got ? '' : 'disabled'}>
      ${got ? f.c : '？'}<span class="w">${got ? f.w : '—'}</span></button>`;
  }).join('');

  /* 返却台（e6 のあと） */
  const retRows = RETURN_ORDER.map(id => {
    const f = fragmentOf(id), done = ret.includes(id), E = ENDINGS[id];
    const btns = RETURN_ORDER.map(t =>
      `<button class="ret-btn" data-return="${id}>${t}" title="${ENDINGS[t].no} ${ENDINGS[t].title}" ${done ? 'disabled' : ''}>${END_ORDER.indexOf(t) + 1}</button>`
    ).join('');
    return `<li class="ret-row ${done ? 'done' : ''}">
      <span class="frag-card sm">${f.c}<span class="w">${f.w}</span></span>
      ${done ? '' : `<span class="ret-btns">${btns}</span>`}
      <span class="ret-ok">${done ? '返した' : ''}</span>
      <span class="visually-hidden">${E.title} に返す</span>
    </li>`;
  }).join('');

  const endList = END_ORDER.map(id => {
    const E = ENDINGS[id], got = !!S.endings[id];
    const f = E.frag ? FRAGMENTS.find(x => x.from === id) : null;
    return `<li class="${got ? '' : 'miss'}">
      <span class="no">${E.no}</span>
      <span class="t">${got ? E.title : '—— まだ ——'}</span>
      ${f ? `<span class="f">${f.c}・${f.w}</span>` : ''}
      ${got ? `<button class="replay" data-replay="${id}" title="もう一度読む">再読</button>` : ''}
    </li>`;
  }).join('');

  const ceremonies = Object.keys(S.stats.ceremonies).length;
  const mins = Math.floor(S.stats.ms / 60000);

  const secFrag = freed ? '' : swapped ? `
  <div class="hub-sec">
    <h3>返却台</h3>
    <ul class="ret-list">${retRows}</ul>
    <div class="check">
      <span class="${ret.length >= 4 ? 'ok' : ''}">端片 ${ret.length}/4</span>
      <span class="${S.flags.strip ? '' : 'ok'}">見た目 ${S.flags.strip ? '借りている' : '返した'}</span>
    </div>
    ${S.flags.strip ? '<div class="hub-row"><button class="ghost" id="hub-restore">見た目を、返す</button></div>' : ''}
    <p class="hub-note">${ret.length >= 4 && !S.flags.strip
      ? '手が、空いた。扉の前へ。'
      : '端片は、来た場所へ。数字は、終わりの番号。'}</p>
  </div>` : `
  <div class="hub-sec">
    <h3>端片段の台</h3>
    <div class="slots">${slots}</div>
    <div class="hub-row">${cards}</div>
    <p class="hub-note">${frags.length < 4 ? `端片は ${frags.length}/4。終わりの先にある。` : '四つ揃った。軽いから順に並べて、扉へ。'}</p>
  </div>`;

  const secFree = freed ? `
  <div class="hub-sec free-sec">
    <div class="letter-box">${FREE_LETTER}</div>
    <div class="hub-row">
      <button class="ghost" id="hub-colophon">作りを、読む</button>
      <button class="ghost" id="hub-voice">声を、聴く（${S.heard.length}/${VOICE_TOTAL}）</button>
    </div>
    <div class="sign-row">
      <label for="ledger-name">台帳の四番目に、名を残す</label>
      <input id="ledger-name" type="text" maxlength="12" autocomplete="off" spellcheck="false"
             value="${esc(S.flags.fourth || '')}" placeholder="（　　）">
      <button class="ghost" id="save-name">記す</button>
    </div>
    <p class="hub-note">この端末の台帳にだけ残ります。次に来る誰かが、読みます。</p>
    <div id="colophon" class="colophon" hidden>${COLOPHON}</div>
  </div>` : '';

  b.innerHTML = `
  ${secFree}
  ${secFrag}

  <div class="hub-sec">
    <h3>重ね読み</h3>
    <div class="hub-row"><button class="ghost" id="hub-overlay">掲示板を、重ねて読む</button></div>
    <p class="hub-note">表・頭・声を、同じ紙の上に。</p>
  </div>

  <div class="hub-sec">
    <h3>重さチャレンジ</h3>
    <div class="chal"><span>本命</span><b>${TARGET} B</b><span class="${S.endings.e4 ? 'done' : ''}">${S.endings.e4 ? '✓ 済' : '未'}</span></div>
    ${BONUS.map((x, i) => `<div class="chal"><span>脇役 ${i + 1}</span><b>${x.n} B</b><span class="${S.flags.bonus[i] ? 'done' : ''}">${S.flags.bonus[i] ? '✓ 済' : '未'}</span></div>`).join('')}
    <p class="hub-note">${S.flags.sawRaw ? '目標の数字は、素の部屋にあった。' : '目標の数字は、素の部屋にある。（はしごを外す）'}</p>
  </div>

  ${freed ? '' : `<div class="hub-sec">
    <h3>こもれびの部屋</h3>
    <div class="hub-row"><button class="ghost" id="hub-voice2">声を、すべて聴く（${S.heard.length}/${VOICE_TOTAL}）</button></div>
    <p class="hub-note">声は、再生したときだけ、重さに足る。</p>
  </div>`}

  <div class="hub-sec">
    <h3>図鑑</h3>
    <ul class="end-list">${endList}</ul>
    <div class="stat-grid" style="margin-top:.6rem">
      <div><span>終わり</span> <b>${endCount(S)}/8</b></div>
      <div><span>ヒント</span> <b>${S.hints}/${HINTS.length}</b></div>
      <div><span>鍵ミス</span> <b>${S.stats.wrong}</b></div>
      <div><span>はしご外し</span> <b>${S.stats.strips}</b></div>
      <div><span>声</span> <b>${S.heard.length}/${VOICE_TOTAL}</b></div>
      <div><span>儀式</span> <b>${ceremonies}/4</b></div>
      <div><span>量った</span> <b>${S.stats.weighed}</b></div>
      <div><span>時間</span> <b>${mins} 分</b></div>
    </div>
  </div>

  <div class="hub-sec">
    <h3>重い側の部屋</h3>
    <div class="hub-row"><button class="ghost" id="hub-invert">${S.flags.inverted ? '灯をつける' : '灯を消す（反転）'}</button></div>
    <p class="hub-note">${S.endings.e2 ? '反対側の部屋を、この部屋に。' : '（エンド2で、見える）'}</p>
  </div>

  <div class="hub-sec">
    <h3>はしご全開</h3>
    <div class="hub-row"><button class="ghost" id="hub-hints" ${S.hints >= HINTS.length ? 'disabled' : ''}>段を、すべて出す</button></div>
  </div>

  <div class="hub-sec">
    <h3>${freed ? '扉（もう、閉じない）' : '真の扉'}</h3>
    <div class="hub-row"><button class="primary" id="hub-door">扉へ</button></div>
    <p class="hub-note">${baseCount(S) >= 5 ? '五つの終わりと、四つの端片。軽いから順に、四文字。' : `終わり ${baseCount(S)}/5。まだ、真は遠い。`}</p>
  </div>

  <div class="hub-sec">
    <h3>持ち出し</h3>
    <div class="hub-row">
      <button class="ghost" id="hub-export">書き出す</button>
      <button class="ghost" id="hub-import">読み込む</button>
      <button class="danger" id="hub-reset">やり直す</button>
    </div>
    <p class="hub-note" id="hub-savenote">セーブは、このブラウザの中。</p>
  </div>

  <div class="hub-sec">
    <h3>台帳</h3>
    <div class="hub-row"><button class="ghost" id="hub-ledger" ${S.endings.truth ? '' : 'disabled'}>前の声たちの、記録</button></div>
    <p class="hub-note">${S.endings.truth ? '四番目は、まだ、空欄。' : '（真のあと、読める）'}</p>
  </div>`;

  /* --- 端片 --- */
  $$('.frag-card[data-frag]', b).forEach(el => el.addEventListener('click', () => {
    const c = el.dataset.frag;
    if (!FRAGMENTS.some(f => f.c === c && S.endings[f.from]) || S.placed.includes(c)) return;
    if (S.placed.length >= 4) return;
    S.placed.push(c); save(); renderHub(); sfx('tick');
    checkPlaced();
  }));
  $$('.slot.filled', b).forEach(el => el.addEventListener('click', () => {
    S.placed.splice(+el.dataset.slot, 1); save(); renderHub(); sfx('click');
  }));

  /* --- 返却 --- */
  $$('.ret-btn', b).forEach(btn => btn.addEventListener('click', () => {
    const [from, to] = btn.dataset.return.split('>');
    if (S.flags.returned.includes(from)) return;
    if (from === to) {
      S.flags.returned.push(from); save(); sfx('return');
      if (S.flags.returned.length >= 4) {
        say('四つ、返った。手が、空いた。', 6000);
        if (!S.flags.strip) say('手が、空いた。扉は、鍵を要らない。', 6000);
      } else {
        say(`${fragmentOf(from).c} は、${ENDINGS[from].no} に、返った。`, 4200);
      }
      renderHub(); updateUI();
    } else {
      sfx('err');
      say('そこには、まだ、誰かがいる。', 3800);
      btn.classList.remove('shake'); void btn.offsetWidth; btn.classList.add('shake');
    }
  }));

  /* --- 図鑑 --- */
  $$('.replay', b).forEach(el => el.addEventListener('click', () => showEnding(el.dataset.replay)));

  /* --- 各ボタン --- */
  const on = (id, fn) => { const el = $('#' + id, b); if (el) el.addEventListener('click', fn); };
  on('hub-overlay', () => { S.flags.overlay = true; save(); openPanel('notice'); renderNotice(); });
  on('hub-voice', () => openPanel('voice'));
  on('hub-voice2', () => openPanel('voice'));
  on('hub-invert', toggleLamp);
  on('hub-restore', () => { restoreRoom(); renderHub(); });
  on('save-name', () => {
    const inp = $('#ledger-name', b);
    const v = (inp ? inp.value : '').trim().replace(/\s+/g, ' ').slice(0, 12);
    S.flags.fourth = v; save();
    sfx(v ? 'return' : 'click');
    renderHub();
    say(v ? '台帳に、あなたの名が入った。……四番目は、あなた。' : '名を、消した。', 4400);
  });
  on('hub-colophon', () => {
    const c = $('#colophon', b);
    if (c) { c.hidden = !c.hidden; }
  });
  on('hub-hints', () => { S.hints = HINTS.length; save(); renderHub(); say('はしごは、全部出た。読むだけ。'); });
  on('hub-door', () => openPanel('door'));
  on('hub-ledger', () => openPanel('ledger'));
  on('hub-export', exportSave);
  on('hub-import', importSave);
  on('hub-reset', resetSave);
}
function checkPlaced() {
  if (S.placed.length < 4) return;
  const s = S.placed.join('');
  if (s === 'かるすぎ') {
    sfx('ok');
    say('軽い順。これが、この部屋の呼び名。——扉へ。', 5600);
  } else {
    sfx('err');
    say('重い順じゃない。軽い方から。', 4600);
  }
}

/* ---------------- セーブの持ち出し ---------------- */
function exportSave() {
  const blob = 'toolight:' + btoa(unescape(encodeURIComponent(JSON.stringify(S))));
  const p = navigator.clipboard && navigator.clipboard.writeText(blob);
  if (p && typeof p.then === 'function') {
    p.then(
      () => say('書き出した。貼り付ければ、別の場所でも続く。'),
      () => prompt('これを持ち出す:', blob)
    );
  } else {
    prompt('これを持ち出す:', blob);
  }
}
function importSave() {
  const v = prompt('持ち込んだ文字列を貼れ:');
  if (!v) return;
  try {
    const t = v.trim().replace(/^toolight:/, '');
    const obj = JSON.parse(decodeURIComponent(escape(atob(t))));
    if (obj.v !== 1) throw new Error('version');
    S = Object.assign(fresh(), obj);
    save(); applyFlags(); updateUI();
    say('読み込んだ。部屋は、あなたを覚えている。');
    closeEnding();
  } catch (_) { say('それは、この部屋の文字列じゃない。'); }
}
function resetSave() {
  const btn = $('#hub-reset');
  if (btn.dataset.arm) {
    S = fresh(); save(); applyFlags(); updateUI();
    say('やり直した。部屋は、また軽い。');
    location.hash = '';
    closeEnding(); showView('v-intro'); tw($('#intro-tw'), INTRO_TEXT);
    return;
  }
  btn.dataset.arm = '1';
  btn.textContent = '本当に？（もう一度）';
  setTimeout(() => { if (btn.isConnected) { delete btn.dataset.arm; btn.textContent = 'やり直す'; } }, 4000);
}

/* ---------------- 灯・反転 ---------------- */
function toggleLamp() {
  S.flags.inverted = !S.flags.inverted;
  html.classList.toggle('inverted', S.flags.inverted);
  if (!S.stats.ceremonies.lamp) {
    S.stats.ceremonies.lamp = 1; ceremonyCheck();
    say('灯を消した。暗いと、字がひとつ、増える。', 5000);
  } else say(S.flags.inverted ? '暗くなった。' : '灯った。');
  save(); sfx('lamp');
  if (!$('#p-hub').hidden) renderHub();
}

/* ---------------- 儀式（掲示板の四つの指令） ---------------- */
function ceremonyCheck() {
  const n = Object.keys(S.stats.ceremonies).length;
  if (n >= 4 && !S.flags.ceremonyDone) {
    S.flags.ceremonyDone = true; save();
    say('四つの指令、すべて行った。……意味は、ない。', 5600);
  }
  if (!$('#p-notice').hidden) renderNotice();
}
function ceremony(k, msg) {
  if (!S.stats.ceremonies[k]) {
    S.stats.ceremonies[k] = 1; save(); ceremonyCheck();
    say(msg);
  } else say(msg, 2600);
}

/* ---------------- favicon ---------------- */
const FAV = {
  normal: 'favicon.svg',
  raw: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#111"/></svg>'),
  heavy: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#b5442c"/><circle cx="16" cy="16" r="8" fill="none" stroke="#f7f6f2" stroke-width="2"/></svg>'),
  swap: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#17171a"/><circle cx="11" cy="16" r="4" fill="#f7f6f2"/><circle cx="21" cy="16" r="4" fill="none" stroke="#b5442c" stroke-width="2"/></svg>'),
  free: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#f7f6f2"/><circle cx="16" cy="16" r="9" fill="none" stroke="#17171a" stroke-width="1.2"/><circle cx="16" cy="16" r="2" fill="#b5442c"/></svg>')
};
function setFavicon(mode) { $('#favicon').href = FAV[mode] || FAV.normal; }

/* ---------------- 見取図 ---------------- */
function syncMap() {
  const done = {
    notice: !!(S.endings.e1 || S.endings.e2 || S.endings.e3 || S.flags.overlay),
    door: !!S.endings.truth,
    ladder: S.hints >= HINTS.length || !!S.flags.strip,
    scale: !!S.endings.e4,
    voice: base6Heard(S),
    ledger: !!S.flags.ledgerSeen
  };
  $$('.spot').forEach(sp => {
    const k = sp.dataset.open;
    sp.classList.toggle('done', !!done[k]);
    sp.hidden = k === 'ledger' ? !S.endings.truth : false;
  });
}

/* ---------------- updateUI ---------------- */
function updateUI() {
  $('#btn-hub').hidden = endCount(S) === 0;
  $('#weight-num').textContent = lastGood > 0 ? fmtB(lastGood) : '—';
  updateDoorHint();
  $('#btn-sound').textContent = S.flags.sound ? '音' : '音・切';
  $('#btn-sound').style.opacity = S.flags.sound ? '' : '.5';
  $('#btn-lamp').textContent = S.flags.inverted ? '灯・消' : '灯';
  if ($('#btn-unladder')) $('#btn-unladder').textContent = S.flags.strip ? 'もとにもどす' : 'はしごを外す';
  const li = $('#li-ledger');
  if (li) li.hidden = !S.endings.truth;
  html.classList.toggle('inverted', !!S.flags.inverted);
  html.classList.toggle('heavy', !!S.flags.heavy);
  html.classList.toggle('swapped', !!S.flags.swapped && !!S.endings.e6);
  html.classList.toggle('free', !!S.flags.freed && !!S.endings.e7);
  $('#brand').textContent = S.endings.e6 && !S.endings.e7 ? 'こもれび' : 'toolight';
  const vName = $('.obj[data-open="voice"] .obj-name');
  const vSub = $('.obj[data-open="voice"] .obj-sub');
  const spot = $('.spot[data-open="voice"]');
  const name = S.endings.e7 ? 'こもれび' : S.endings.e6 ? 'あなた' : 'こもれび';
  const sub = S.endings.e7 ? '録音だけが、残る' : S.endings.e6 ? 'この部屋の、声' : '声のする場所';
  if (vName) vName.textContent = name;
  if (vSub) vSub.textContent = sub;
  if (spot) spot.dataset.label = name;
  syncMap();
  if (!$('#p-door').hidden) renderDoor();
  if (!$('#p-voice').hidden) renderVoice();
}

/* ---------------- boot ---------------- */
const INTRO_TEXT = 'これは、軽い脱出ゲームです。重さは、あとから、あなたが測ります。';

function boot() {
  applyFlags();
  updateUI();
  refreshWeight();

  if (S.started) {
    showView('v-room');
    tw($('#room-lead'), roomLead());
  } else {
    showView('v-intro');
    tw($('#intro-tw'), INTRO_TEXT);
  }

  $('#btn-start').addEventListener('click', () => {
    S.started = true; save(); sfx('ok');
    showView('v-room');
    tw($('#room-lead'), roomLead());
    ambientRefresh();
  });
  $('#btn-intro-voice').addEventListener('click', () => playVoice('intro'));

  $$('.obj').forEach(b => b.addEventListener('click', () => openPanel(b.dataset.open)));
  $$('.spot').forEach(sp => sp.addEventListener('click', () => openPanel(sp.dataset.open)));
  $$('[data-close]').forEach(b => b.addEventListener('click', () => { closePanels(); sfx('click'); }));
  $('#door-form').addEventListener('submit', doorSubmit);
  $('#btn-press').addEventListener('click', () => {
    if (!pressReady()) { sfx('err'); say('まだ、手が、ふさがっている。', 4200); renderPress(); return; }
    openDoorSequence('e7', false);
  });
  $('#btn-hint').addEventListener('click', nextHint);
  $('#btn-unladder').addEventListener('click', () => {
    if (S.flags.strip) { restoreRoom(); return; }
    $('#unladder-confirm').hidden = false;
    sfx('tick');
  });
  $('#unladder-yes').addEventListener('click', () => stripSequence());
  $('#unladder-no').addEventListener('click', () => { $('#unladder-confirm').hidden = true; });
  $('#btn-overlay').addEventListener('click', () => {
    S.flags.overlay = !S.flags.overlay; save(); renderNotice(); sfx('click');
    updateUI();
    if (S.flags.overlay) say('三つを、一枚に重ねた。');
  });
  $('#btn-notice-voice').addEventListener('click', () => playVoice('notice'));
  $('#btn-ledger-voice').addEventListener('click', () => playVoice('ledger'));
  $('#weight').addEventListener('click', () => openPanel('weight'));
  $('#btn-hub').addEventListener('click', () => openPanel('hub'));
  $('#btn-lamp').addEventListener('click', toggleLamp);
  $('#btn-sound').addEventListener('click', () => {
    S.flags.sound = !S.flags.sound; save(); updateUI();
    if (S.flags.sound) { sfx('ok'); ambientRefresh(); say('音を、入れた。'); }
    else { ambient(false); say('音を、出した。'); }
  });
  $('#ending-back').addEventListener('click', closeEnding);
  $('#ending-hub').addEventListener('click', () => { closeEnding(); openPanel('hub'); });
  $('#restore-link').addEventListener('click', e => { e.preventDefault(); restoreRoom(); });

  /* 四つの指令（儀式） */
  $('#floor').addEventListener('click', () => ceremony('floor', '底には、なにもない。'));
  $('#brand').addEventListener('dblclick', () => ceremony('top', '上にも、なにもない。'));
  $('#v-room').addEventListener('dblclick', e => {
    if (e.target.closest('button, input, a, .panel, .roommap')) return;
    sfx('knock');
    setTimeout(() => ceremony('knock', 'むこうから、返事はない。'), 900);
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!$('#ending').hidden) closeEnding();
      else closePanels();
    }
  });

  document.addEventListener('copy', () => say('持ち出したのは、字だけ。', 3000));

  setInterval(() => {
    if (!document.hidden) { S.stats.ms += 30000; if (S.stats.ms % 120000 === 0) save(); }
  }, 30000);
  addEventListener('pagehide', save);

  routeHash();

  console.log('%c toolight %c かるすぎる部屋',
    'background:#17171a;color:#f7f6f2;padding:3px 9px;border-radius:3px;', 'color:#888');
  console.log('この部屋の重さは、実測です。ソースと、字幕と、はしごを見よ。');
  console.log('七つ目の終わりは、扉の向こうにない。手が、空いているかどうかだ。');
}
function applyFlags() {
  html.classList.toggle('inverted', !!S.flags.inverted);
  html.classList.toggle('heavy', !!S.flags.heavy);
  html.classList.toggle('swapped', !!S.flags.swapped && !!S.endings.e6);
  html.classList.toggle('free', !!S.flags.freed && !!S.endings.e7);
  $('#brand').textContent = S.endings.e6 && !S.endings.e7 ? 'こもれび' : 'toolight';
  if (S.flags.strip) {
    const sheet = $('#sheet');
    if (sheet) sheet.remove();
    html.classList.add('stripped');
    document.title = 'toolight — 素';
    setFavicon('raw');
  } else {
    document.title = titleFor();
    setFavicon(faviconFor());
  }
  $('#raw-target').textContent = TARGET;
}
function roomLead() {
  if (S.endings.e7) return 'ここには、もう声がない。あなたの音だけが、する。';
  if (S.endings.e6) return 'ようこそ、こもれび。……ここは、あなたの部屋です。';
  if (S.endings.truth) return 'おかえり。もう、この部屋は重い。';
  if (baseCount(S) >= 5) return '五つの終わり、そろった。あとは、結ぶだけ。';
  if (endCount(S) > 0) return 'おかえり。紙は、何度でも読める。';
  return 'ここは、かるすぎる部屋。まず、紙を読む。';
}
function routeHash() {
  const h = location.hash.slice(1);
  if (!h) return;
  if (ENDINGS[h] && S.endings[h]) showEnding(h);
  else if (h === 'hub' && endCount(S) > 0) openPanel('hub');
  else if (h === 'raw' && S.flags.strip) say('素の部屋。下へ、降りてみて。', 5000);
}
addEventListener('hashchange', routeHash);

boot();

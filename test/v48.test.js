const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const doms = [];
after(() => { doms.forEach(d => { try { d.window.close(); } catch (e) { /* redan stängt */ } }); });
let JSDOM;
try { ({ JSDOM } = require('jsdom')); } catch (e) { JSDOM = null; }

/* Startar hela sidan i jsdom utan nätverk: sidans egna skript körs, sedan v4.1-tillägget och v4.8-tillägget. */
function boot({ withSupabase } = {}) {
  let html = read('index.html');
  // Alla skript i samma ordning som i index.html (externa som supabase/peerjs hoppas över).
  const scripts = [...html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)]
    .map(m => m[1] ? (/^https?:/.test(m[1]) || /peerjs/.test(m[1]) ? '' : read(m[1].split('?')[0])) : m[2]);
  html = html.replace(/<script[\s\S]*?<\/script>/g, '');
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://aldur13.github.io/Flashcards/' });
  doms.push(dom);
  const w = dom.window;
  const inserted = [];
  w.Peer = class {
    constructor(id) { this.id = id; this.h = {}; }
    on(n, f) { this.h[n] = f; return this; }
    destroy() { this.destroyed = true; }
    reconnect() {}
  };
  // Riktiga <script>-element, så att `let T` delas mellan sidans skript precis som i webbläsaren.
  const run = code => { const el = w.document.createElement('script'); el.textContent = code; w.document.body.appendChild(el); };
  if (withSupabase) {
    const channel = { on() { return channel; }, subscribe() { return channel; }, send() {} };
    const client = {
      auth: { setSession: async () => ({}) },
      from: table => ({ insert: async row => { inserted.push({ table, row }); return {}; } }),
      channel: () => channel,
      removeChannel() {}
    };
    w.FLASHCARDS_SUPABASE_CONFIG = { url: 'https://x.supabase.co', key: 'anon' };
    w.supabase = { createClient: () => client };
    w.localStorage.setItem('jk-konto', JSON.stringify({ refresh_token: 'r' }));
  }
  scripts.forEach(code => { if (code) { try { run(code); } catch (e) { /* skript som kräver nätverk */ } } });
  if (withSupabase) w.flashcardsGetAccessToken = async () => 'token';
  return { w, inserted };
}

const fakeConn = () => ({ open: true, sent: [], closed: false, send(m) { this.sent.push(m); }, close() { this.closed = true; } });

test('version badge and title say v5.8', { skip: !JSDOM }, () => {
  const { w } = boot();
  assert.equal(w.document.getElementById('v41-badge').textContent, 'Plugga v5.8');
  assert.equal(w.document.title, 'Plugga v5.8 — plugga, tävla och skriv');
  assert.doesNotMatch(read('flashcards-v42-resume.js') + read('flashcards-v43-multijudge.js'), /Flashcards v4\.[23]'/);
  assert.equal(w.FLASHCARDS_VERSION, '5.8');
});

test('game codes only use characters that cannot be confused, and tokens are long and random', { skip: !JSDOM }, () => {
  const { w } = boot();
  const seen = new Set();
  for (let i = 0; i < 500; i++) {
    const code = w.eval('tKod()');
    assert.match(code, /^[ACDEFHJKMNPRTWXY34679]{5}$/);
    seen.add(w.eval('tToken()'));
  }
  assert.equal(seen.size, 500);
  [...seen].forEach(t => assert.match(t, /^[A-Z2-9]{16}$/));
});

test('the lobby shows the code in a monospace font instead of Fraunces', () => {
  const html = read('index.html');
  assert.match(html, /id="tKodVis"[^>]*font-family:ui-monospace/);
  assert.doesNotMatch(html, /font-family:'Fraunces',serif;font-size:46px;letter-spacing:6px/);
});

test('the host can choose their own name and it is used in the lobby', { skip: !JSDOM }, () => {
  const { w } = boot();
  w.eval('tInst()');
  const input = w.document.getElementById('tHostNamn');
  assert.ok(input, 'name field exists on the create-game screen');
  input.value = 'Ellen<b>';
  w.document.getElementById('tGo').disabled = false;
  w.document.getElementById('tGo').click();
  assert.equal(w.eval('T.sp.h.namn'), 'Ellenb');
  assert.equal(w.localStorage.getItem('flod-host-namn'), 'Ellenb');
  w.eval('T.peer').h.open(); // lobbyn visas när anslutningen är uppe
  assert.match(w.document.getElementById('modTavla').textContent, /Ellenb/);
});

test('an empty host name falls back to "Värd" and joiners with the same name get a number', { skip: !JSDOM }, () => {
  const { w } = boot();
  w.eval("tSkapa({sek:60,rundor:1,max:8,kat:['x']})");
  assert.equal(w.eval('T.sp.h.namn'), 'Värd');
  const c = fakeConn();
  w.eval('tHostData')(c, { t: 'join', namn: 'värd' });
  assert.equal(c.sent[0].t, 'valkommen');
  assert.equal(c.sent[0].namn, 'värd 2');
});

test('a player who has not ticked the public-history box can still join a match where the host did', { skip: !JSDOM }, () => {
  const { w } = boot();
  w.eval("tSkapa({sek:60,rundor:1,max:8,kat:['x'],hostNamn:'Ellen'})");
  w.eval('T.historyConsent=true');
  const anna = fakeConn(), bo = fakeConn();
  w.eval('tHostData')(anna, { t: 'join', namn: 'Anna', historyConsent: false });
  w.eval('tHostData')(bo, { t: 'join', namn: 'Bo', historyConsent: true });
  assert.equal(anna.sent[0].t, 'valkommen');
  assert.ok(!anna.sent.some(m => m.t === 'avvisa'));
  assert.equal(bo.sent[0].t, 'valkommen');
  const lobby = w.document.getElementById('modTavla').textContent;
  assert.match(lobby, /1 av 2 andra spelare har godkänt/);
  assert.match(lobby, /Inte offentligt/);
});

function playOneRound(w, hostConsent) {
  w.eval("tSkapa({sek:60,rundor:1,max:8,kat:['x'],hostNamn:'Ellen'})");
  w.eval(`T.historyConsent=${hostConsent}`);
  const anna = fakeConn(), bo = fakeConn();
  w.eval('tHostData')(anna, { t: 'join', namn: 'Anna', historyConsent: false });
  w.eval('tHostData')(bo, { t: 'join', namn: 'Bo', historyConsent: true });
  w.eval("T.historyRounds=[];T.matchId='m1';T.matchStartedAt=new Date().toISOString();T.fas='visar';T.tot={h:{namn:'Ellen',summa:0,vinster:0}};T.fragor=[{q:'F',a:'A'}];");
  w.eval('tSand')({
    t: 'resultat', nr: 1, tot: 1, fraga: 'Vad är 1+1?', facit: '2',
    rader: [
      { namn: 'Ellen', svar: 'två', poang: 90, kommentar: 'Rätt', fel: '' },
      { namn: 'Anna', svar: 'hemligt svar', poang: 70, kommentar: 'Nästan', fel: '' },
      { namn: 'Bo', svar: 'tvåa', poang: 60, kommentar: 'Ok', fel: '' }
    ]
  });
}

const tick = () => new Promise(r => setTimeout(r, 20));

test('published history keeps consenting answers and marks the others "not public" without their text or score', { skip: !JSDOM }, async () => {
  const { w, inserted } = boot({ withSupabase: true });
  playOneRound(w, true);
  w.eval('tSlutHost')();
  await tick();
  assert.equal(inserted.length, 1);
  assert.equal(inserted[0].table, 'match_history');
  const answers = inserted[0].row.rounds[0].answers;
  assert.equal(answers.length, 3);
  const text = JSON.stringify(inserted[0].row);
  assert.ok(!text.includes('hemligt svar'), 'non-consenting answer text never leaves the browser');
  assert.ok(!/Ellen|Anna|"Bo"/.test(text), 'real names are never published');
  const hidden = answers.filter(a => a.public === false);
  assert.equal(hidden.length, 1);
  assert.equal(hidden[0].answer, '');
  assert.equal(hidden[0].score, null);
  assert.equal(answers.filter(a => a.public === true).length, 2);
  assert.match(w.eval('T.historyPublishStatus'), /1 svar visas som "Inte offentligt"/);
});

test('nothing is published when the host has not consented, but the match is still saved locally', { skip: !JSDOM }, async () => {
  const { w, inserted } = boot({ withSupabase: true });
  playOneRound(w, false);
  w.eval('tSlutHost')();
  await tick();
  assert.equal(inserted.length, 0);
  assert.match(w.eval('T.historyPublishStatus'), /värden har inte godkänt/);
  const local = JSON.parse(w.localStorage.getItem('flashcards-v41-history'));
  assert.equal(local.length, 1);
  assert.equal(local[0].rounds[0].answers.length, 3);
});

test('answer box: paste, drop and Ctrl+V are blocked, normal typing and other boxes are not', { skip: !JSDOM }, () => {
  const { w } = boot();
  const d = w.document;
  d.body.insertAdjacentHTML('beforeend', '<textarea id="tSvar"></textarea><textarea id="annan"></textarea>');
  const box = d.getElementById('tSvar'), other = d.getElementById('annan');
  const fire = (el, ev) => { el.dispatchEvent(ev); return ev.defaultPrevented; };
  assert.ok(fire(box, new w.Event('paste', { bubbles: true, cancelable: true })));
  assert.ok(fire(box, new w.Event('drop', { bubbles: true, cancelable: true })));
  assert.ok(fire(box, new w.KeyboardEvent('keydown', { key: 'v', ctrlKey: true, bubbles: true, cancelable: true })));
  assert.ok(fire(box, new w.KeyboardEvent('keydown', { key: 'Insert', shiftKey: true, bubbles: true, cancelable: true })));
  assert.ok(fire(box, new w.InputEvent('beforeinput', { inputType: 'insertFromPaste', bubbles: true, cancelable: true })));
  assert.ok(!fire(box, new w.InputEvent('beforeinput', { inputType: 'insertText', data: 'a', bubbles: true, cancelable: true })));
  assert.ok(!fire(box, new w.KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true })));
  assert.ok(!fire(other, new w.Event('paste', { bubbles: true, cancelable: true })), 'other fields can still paste');
  assert.match(d.getElementById('v48-paste-note').textContent, /klistra in/);
});

test('answer box: a sudden jump of text without a paste event is reverted, typing is kept', { skip: !JSDOM }, () => {
  const { w } = boot();
  const d = w.document;
  d.body.insertAdjacentHTML('beforeend', '<textarea id="tSvar"></textarea>');
  const box = d.getElementById('tSvar');
  let seen = 0;
  box.addEventListener('input', () => { seen++; });
  box.focus();
  box.value = 'Stockholm';
  box.dispatchEvent(new w.Event('input', { bubbles: true }));
  assert.equal(box.value, 'Stockholm');
  assert.equal(seen, 1);
  box.value = 'Stockholm ' + 'x'.repeat(200);
  box.dispatchEvent(new w.Event('input', { bubbles: true }));
  assert.equal(box.value, 'Stockholm', 'jump reverted');
  assert.equal(seen, 1, 'the game never sees the pasted text');
  box.value = 'Stockholm är huvudstad';
  box.dispatchEvent(new w.Event('input', { bubbles: true }));
  assert.equal(box.value, 'Stockholm är huvudstad');
});

test('the answer box markup tells players that pasting is off', () => {
  assert.match(read('index.html'), /Det går inte att klistra in text här/);
});

test('v5.5 status and v5.8 competition add-ons load after the language extension and are syntax checked in CI', () => {
  const html = read('index.html');
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1].split('?')[0]);
  assert.ok(scripts.indexOf('flashcards-v55-tournament-status.js') < scripts.indexOf('sprak-v57.js'));
  assert.equal(scripts[scripts.length - 1], 'flashcards-v58-tavla.js');
  assert.match(read('.github/workflows/ci.yml'), /node --check flashcards-v49-writing\.js/);
  assert.match(read('.github/workflows/ci.yml'), /node --check flashcards-v55-tournament-status\.js/);
  assert.match(read('.github/workflows/ci.yml'), /node --check flashcards-v58-tavla\.js/);
  assert.match(read('.github/workflows/ci.yml'), /node --check sprak-v57\.js/);
  assert.match(read('test/package.json'), /v49-writing\.test\.js/);
});

test('README links to the Groq key guide and the guide covers the key steps', () => {
  assert.match(read('README.md'), /GROQ-NYCKEL\.md/);
  const g = read('GROQ-NYCKEL.md');
  assert.match(g, /console\.groq\.com\/keys/);
  assert.match(g, /Create API Key/);
  assert.match(g, /gsk_/);
});

test('practice: Enter grades the answer, Shift+Enter gives a new line, Enter after grading does nothing', { skip: !JSDOM }, () => {
  const { w } = boot();
  const d = w.document;
  w.eval('window.__n=0;check=function(){window.__n++;}');
  const ans = d.getElementById('ans');
  const press = (opts) => { const ev = new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...opts }); ans.dispatchEvent(ev); return ev.defaultPrevented; };
  assert.ok(press({}), 'plain Enter is taken over');
  assert.equal(w.__n, 1);
  assert.ok(!press({ shiftKey: true }), 'Shift+Enter keeps the browser default (new line)');
  assert.equal(w.__n, 1);
  d.getElementById('res').innerHTML = '<div>Rätt!</div>';
  press({});
  assert.equal(w.__n, 1, 'no second grading of the same answer');
  d.getElementById('res').innerHTML = '';
  press({ ctrlKey: true });
  assert.equal(w.__n, 2, 'Ctrl+Enter still works');
});

test('competition: Enter locks in the answer, Shift+Enter gives a new line', { skip: !JSDOM }, () => {
  const { w } = boot();
  const d = w.document;
  w.eval("tSkapa({sek:60,rundor:1,max:8,kat:['x']});window.__s=0;tSkicka=function(){window.__s++;};tRundaVy(1,1,'Fråga?');");
  const box = d.getElementById('tSvar');
  assert.ok(box, 'answer box rendered');
  const press = opts => { const ev = new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...opts }); box.dispatchEvent(ev); return ev.defaultPrevented; };
  assert.ok(press({}));
  assert.equal(w.__s, 1);
  assert.ok(!press({ shiftKey: true }));
  assert.equal(w.__s, 1);
  assert.match(box.placeholder, /Shift\+Enter/);
});

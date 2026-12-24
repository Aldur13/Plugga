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

function boot(url = 'https://aldur13.github.io/plugga/') {
  let html = read('index.html');
  const scripts = [...html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)]
    .map(m => m[1] ? (/^https?:/.test(m[1]) || /peerjs/.test(m[1]) ? '' : read(m[1].split('?')[0])) : m[2]);
  html = html.replace(/<script[\s\S]*?<\/script>/g, '');
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url });
  doms.push(dom);
  const w = dom.window;
  w.Peer = class { constructor() { this.h = {}; } on(n, f) { this.h[n] = f; return this; } destroy() {} reconnect() {} };
  const run = code => { const el = w.document.createElement('script'); el.textContent = code; w.document.body.appendChild(el); };
  scripts.forEach(code => { if (code) { try { run(code); } catch (e) { /* skript som kräver nätverk */ } } });
  return w;
}

function kontoSite(url) {
  const dom = new JSDOM('<body></body>', { runScripts: 'outside-only', url });
  doms.push(dom);
  try { dom.window.eval(read('konto.js')); } catch (e) { /* resten av kontot kräver nätverk */ }
  return dom.window.KONTO_SITE;
}

/* ── Mejllänkar ska skicka tillbaka till den sida man faktiskt använder ── */
test('email redirect follows the renamed site (plugga), not the old Flashcards address', { skip: !JSDOM }, () => {
  assert.equal(kontoSite('https://aldur13.github.io/plugga/'), 'https://aldur13.github.io/plugga');
  assert.equal(kontoSite('https://aldur13.github.io/plugga/index.html'), 'https://aldur13.github.io/plugga');
  assert.equal(kontoSite('https://aldur13.github.io/plugga/?x=1#error=otp_expired'), 'https://aldur13.github.io/plugga');
});

test('email redirect falls back to the official plugga address outside github.io', { skip: !JSDOM }, () => {
  assert.equal(kontoSite('http://localhost:8080/'), 'https://aldur13.github.io/plugga');
  assert.equal(kontoSite('https://aldur13.github.io/'), 'https://aldur13.github.io/plugga');
  assert.equal(kontoSite('https://aldur13.github.io/index.html'), 'https://aldur13.github.io/plugga');
});

test('konto.js no longer hardcodes the old Flashcards address', () => {
  assert.doesNotMatch(read('konto.js'), /github\.io\/Flashcards/);
  assert.doesNotMatch(read('README.md'), /github\.io\/Flashcards/);
});

/* ── Förklaringen: ingen rå markdown, inga påhittade fakta ── */
test('explanation cleaner removes markdown tables, bold and headings', { skip: !JSDOM }, () => {
  const w = boot();
  const rensa = w.pluggaForklaring.rensa;
  const rå = '**Varför var svaret “59” fel?**\n| Steg | Vad du gör | Resultat |\n|------|------------|----------|\n| 1 | Grundregeln | 180 ° |\n### Minnesknep\nYtter = 180 – inre';
  const ut = rensa(rå);
  assert.doesNotMatch(ut, /[|*#]/);
  assert.doesNotMatch(ut, /-{3,}/);
  assert.match(ut, /Varför var svaret “59” fel\?/);
  assert.match(ut, /1 – Grundregeln – 180 °/);
  assert.match(ut, /Ytter = 180 – inre/);
  assert.equal(rensa(null), '');
  assert.equal(rensa('Vanlig text utan markdown.'), 'Vanlig text utan markdown.');
});

test('explanation prompt locks the verdict, forbids invented facts and markdown', { skip: !JSDOM }, () => {
  const w = boot();
  const bas = { shown: 'Hur stor är yttervinkeln vid C?', kort: { a: '121 °' }, svar: '59', feedback: 'Du svarade med den inre vinkeln.' };
  const fel = w.pluggaForklaring.prompt(Object.assign({ verdict: 'fel' }, bas));
  assert.match(fel, /Hitta aldrig på/);
  assert.match(fel, /inga tabeller/);
  assert.match(fel, /Bedömning: fel/);
  assert.match(fel, /Facit: 121 °/);
  assert.match(fel, /Elevens svar: 59/);
  const ratt = w.pluggaForklaring.prompt(Object.assign({ verdict: 'ratt' }, bas));
  assert.match(ratt, /Bedömning: rätt/);
  assert.match(ratt, /får du inte säga att det var fel/);
  assert.match(w.pluggaForklaring.prompt(Object.assign({ verdict: 'nastan' }, bas)), /Bedömning: nästan rätt/);
});

/* ── Svarsloggen ── */
const rad = (w, over) => Object.assign({ id: 7, shown: 'Fråga?', svar: 'mitt svar', verdict: 'fel', feedback: 'tips', kort: { k: 'Geografi', a: 'facit' } }, over);

test('answer log stores each graded answer with question, answer, facit and verdict', { skip: !JSDOM }, () => {
  const w = boot();
  assert.equal(w.loggLasa().length, 0);
  w.loggaSvar(rad(w));
  w.loggaSvar(rad(w, { id: 8, verdict: 'ratt', svar: 'rätt svar' }));
  const a = w.loggLasa();
  assert.equal(a.length, 2);
  assert.equal(a[0].q, 'Fråga?');
  assert.equal(a[0].svar, 'mitt svar');
  assert.equal(a[0].facit, 'facit');
  assert.equal(a[0].k, 'Geografi');
  assert.equal(a[0].verdict, 'fel');
  assert.equal(a[1].verdict, 'ratt');
  assert.equal(a[0].ovk, false);
  assert.match(a[0].t, /^\d{4}-\d\d-\d\dT.*#7$/);
});

test('answer log keeps only the latest 500 and cuts overlong text', { skip: !JSDOM }, () => {
  const w = boot();
  for (let i = 0; i < 505; i++) w.loggaSvar(rad(w, { id: i, svar: 'x'.repeat(2000) }));
  const a = w.loggLasa();
  assert.equal(a.length, 500);
  assert.equal(a[0].id, 5);
  assert.equal(a[499].id, 504);
  assert.equal(a[0].svar.length, 700);
});

test('answer log survives corrupt storage and ignores empty input', { skip: !JSDOM }, () => {
  const w = boot();
  w.localStorage.setItem('plugga-svarslogg-v1', '{trasig json');
  assert.equal(w.loggLasa().length, 0);
  w.localStorage.setItem('plugga-svarslogg-v1', '{"inte":"en lista"}');
  assert.equal(w.loggLasa().length, 0);
  w.localStorage.setItem('plugga-svarslogg-v1', '[1,null,{"id":1,"verdict":"ratt"}]');
  assert.equal(w.loggLasa().length, 1);
  w.loggaSvar(null);
  assert.equal(w.loggLasa().length, 1);
});

test('an upheld appeal updates the logged verdict and marks it', { skip: !JSDOM }, () => {
  const w = boot();
  const r = rad(w);
  w.loggaSvar(r);
  w.loggaSvar(rad(w, { id: 9 }));
  w.loggUppdatera(r, 'ratt');
  const a = w.loggLasa();
  assert.equal(a[0].verdict, 'ratt');
  assert.equal(a[0].ovk, true);
  assert.equal(a[1].verdict, 'fel');
  assert.equal(a[1].ovk, false);
  w.loggUppdatera({ id: 1 }, 'ratt'); // utan loggnyckel: ingenting händer
  assert.equal(w.loggLasa().length, 2);
});

test('Register tab shows the log, filters by verdict, escapes HTML and can be cleared', { skip: !JSDOM }, () => {
  const w = boot();
  w.confirm = () => true;
  w.loggaSvar(rad(w, { id: 1, verdict: 'ratt', shown: 'Rätt fråga' }));
  w.loggaSvar(rad(w, { id: 2, verdict: 'fel', shown: 'Fel fråga', svar: '<img src=x onerror=alert(1)>' }));
  w.regView();
  const box = w.document.getElementById('loggBox');
  assert.ok(box, 'loggBox finns i Register');
  assert.match(box.textContent, /Rätt fråga/);
  assert.match(box.textContent, /Fel fråga/);
  assert.equal(box.querySelector('img'), null, 'svar visas som text, aldrig som HTML');
  assert.match(box.textContent, /<img src=x/);
  assert.ok(box.innerHTML.indexOf('Fel fråga') < box.innerHTML.indexOf('Rätt fråga'), 'senaste först');
  box.querySelector('[data-logf="fel"]').click();
  const efter = w.document.getElementById('loggBox');
  assert.match(efter.textContent, /Fel fråga/);
  assert.doesNotMatch(efter.textContent, /Rätt fråga/);
  w.document.getElementById('loggRensa').click();
  assert.equal(w.loggLasa().length, 0);
  assert.match(w.document.getElementById('loggBox').textContent, /Inga svar loggade/);
});

test('answer log paginates with "Visa fler"', { skip: !JSDOM }, () => {
  const w = boot();
  for (let i = 0; i < 45; i++) w.loggaSvar(rad(w, { id: i, shown: 'Fråga nr ' + i }));
  w.regView();
  assert.equal(w.document.querySelectorAll('#loggBox .reg').length, 30);
  w.document.getElementById('loggMer').click();
  assert.equal(w.document.querySelectorAll('#loggBox .reg').length, 45);
  assert.equal(w.document.getElementById('loggMer'), null);
});

test('grading a question writes it to the log (check wiring)', () => {
  const html = read('index.html');
  assert.match(html, /sistaRattning=\{[^}]*provad:false\};\s*loggaSvar\(sistaRattning\);/);
  assert.match(html, /r\.provad=true;\s*loggUppdatera\(r,d\.verdict\);/);
  assert.match(html, /id="loggBox"/);
});

test('version 6.0 is shown in current web metadata and no file still says 5.0', { skip: !JSDOM }, () => {
  const w = boot();
  assert.equal(w.FLASHCARDS_VERSION, '6.0');
  assert.equal(w.document.title, 'Plugga v6.0 — plugga, tävla och skriv');
  assert.equal(w.document.getElementById('v41-badge').textContent, 'Plugga v6.0');
  assert.match(read('index.html'), /<title>Plugga v6\.0 /);
  assert.match(read('README.md'), /## Version 6\.0 /);
  ['index.html', 'flashcards-v49-writing.js', 'README.md'].forEach(f => assert.doesNotMatch(read(f).replace(/Version 5\.0 – Plugga-varumärke/, ''), /\bv?5\.0\b(?! –)/, f));
});

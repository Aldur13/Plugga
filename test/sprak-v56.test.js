const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const core = require('../sprak-v56.js');
const ROOT = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

test('language importer accepts the requested Language 1#Language 2 text format', () => {
  const parsed = core.parseImport('Language 1#Language 2\napa#affe\nhej#hallo\napa#affe', 'Djur');
  assert.equal(parsed.name, 'Djur');
  assert.deepEqual(parsed.words, [{ a: 'apa', b: 'affe' }, { a: 'hej', b: 'hallo' }]);
});

test('answer matching remains correct for accents and non-Latin scripts', () => {
  assert.equal(core.normalise('Éléphant'), core.normalise('elephant'));
  assert.equal(core.normalise('Привет'), core.normalise('привет'));
  assert.notEqual(core.normalise('Привет'), core.normalise('Пока'));
  assert.equal(core.normalise('東京'), '東京');
  assert.notEqual(core.normalise('東京'), core.normalise('大阪'));
  assert.equal(core.dedupeWords(['Привет#Hello', 'Пока#Bye']).length, 2);
});

test('language importer accepts JSON arrays and a named cards object', () => {
  const array = core.parseImport(JSON.stringify(['apa#affe', ['katt', 'Katze']]));
  assert.equal(array.words.length, 2);
  const object = core.parseImport(JSON.stringify({
    name: 'Djur', language1: 'Svenska', language2: 'Tyska',
    cards: [{ language1: 'apa', language2: 'Affe' }, { a: 'hund', b: 'Hund' }]
  }));
  assert.equal(object.name, 'Djur');
  assert.deepEqual(object.words, [{ a: 'apa', b: 'Affe' }, { a: 'hund', b: 'Hund' }]);
});

test('language importer rejects empty or invalid files and caps oversized imports', () => {
  assert.throws(() => core.parseImport(''), /tom/);
  assert.throws(() => core.parseImport('this is not a pair'), /inga giltiga/);
  const tooMany = Array.from({ length: 510 }, (_, i) => `ord${i}#word${i}`);
  assert.equal(core.parseImport(JSON.stringify(tooMany)).words.length, 500);
});

test('language add-on is loaded by the main site and exposes manual entry, JSON import and three games', () => {
  const html = read('index.html');
  const script = read('sprak-v56.js');
  assert.match(html, /sprak-v56\.js\?v=5\.6-/);
  assert.match(html, /getBuiltInWords/);
  assert.match(script, /sprakCreateDeck/);
  assert.match(script, /sprakAddWord/);
  assert.match(script, /sprakImportFile/);
  assert.match(script, /startWordGame/);
  assert.match(script, /startMemoryGame/);
  assert.match(script, /startRaceGame/);
});

test('geography only reveals the quiz map after starting and the settings button returns to setup', () => {
  const html = read('geografi/index.html');
  const app = read('geografi/assets/app.js');
  const css = read('geografi/assets/styles.css');
  assert.match(html, /id="geo-start-screen"/);
  assert.match(app, /document\.body\.classList\.add\('solo-quiz-active'\)/);
  assert.match(app, /remove\('solo-quiz-active','solo-results-active','multiplayer-active'\)/);
  assert.match(css, /body:not\(\.solo-quiz-active\):not\(\.multiplayer-active\)/);
});

test('v5.6 mobile rules are present for the app and geography iframe', () => {
  const html = read('index.html');
  const css = read('sprak-v56.css');
  const geoCss = read('geografi/assets/styles.css');
  assert.match(html, /@media\(max-width:620px\)/);
  assert.match(html, /#ovaKort \.q\{font-size:clamp/);
  assert.match(html, /#ovaKort textarea\{min-height:132px/);
  assert.match(css, /@media\(max-width:620px\)/);
  assert.match(geoCss, /@media\(max-width:420px\)/);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const repo = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
const source = fs.readFileSync(path.join(repo, 'sprak-v57.js'), 'utf8');

function loadCore() {
  const element = { addEventListener() {}, innerHTML: '', style: {}, dataset: {}, textContent: '' };
  const local = new Map();
  const document = {
    getElementById(id) { return id === 'modSprak' ? element : null; },
    createElement() { return { id: '', textContent: '', appendChild() {}, click() {} }; },
    addEventListener() {},
    head: { appendChild() {} }
  };
  const context = {
    document,
    localStorage: { getItem(k) { return local.get(k) || null; }, setItem(k,v) { local.set(k,String(v)); } },
    window: {},
    console,
    setTimeout,
    clearTimeout,
    Blob: class Blob {},
    URL: { createObjectURL(){return 'blob:test';}, revokeObjectURL(){} },
    Math, Date, Array, String, Number, Object, JSON, RegExp, Error
  };
  context.window = context;
  vm.runInNewContext(source, context, { filename: 'sprak-v57.js' });
  return context.SprakV57Core;
}


function loadApp() {
  const local = new Map([['flod-mode','sprak']]);
  const elements = new Map();
  const documentHandlers = {};
  const rootHandlers = {};
  const root = {id:'modSprak',innerHTML:'',style:{},dataset:{},addEventListener(type,fn){rootHandlers[type]=fn;}};
  const element = id => {
    if (id==='modSprak') return root;
    if (!elements.has(id)) elements.set(id,{id,value:'',innerHTML:'',textContent:'',style:{},dataset:{},files:null,disabled:false,addEventListener(type,fn){this.listeners=this.listeners||{};this.listeners[type]=fn;},focus(){},click(){}});
    return elements.get(id);
  };
  const document = {
    getElementById: element,
    createElement(tag){return {tag,id:'',textContent:'',style:{},click(){},appendChild(){}};},
    addEventListener(type,fn){documentHandlers[type]=fn;},
    querySelector(){return null;},
    head:{appendChild(){} }
  };
  const context = {
    document,localStorage:{getItem(k){return local.has(k)?local.get(k):null;},setItem(k,v){local.set(k,String(v));},removeItem(k){local.delete(k);}},
    window:{},console,setTimeout,clearTimeout,Blob:class Blob{},URL:{createObjectURL(){return 'blob:test';},revokeObjectURL(){}},
    Math,Date,Array,String,Number,Object,JSON,RegExp,Error,Promise,Map,Set,alert(){},confirm(){return true}
  };
  context.window=context;
  vm.runInNewContext(source,context,{filename:'sprak-v57.js'});
  function click(action,dataset={}) {
    const button={dataset:Object.assign({action},dataset)};
    documentHandlers.click({target:{closest(selector){return selector==='[data-action]'?button:null;}}});
  }
  function change(target) { return rootHandlers.change({target}); }
  return {context,local,root,elements,element,click,change};
}

test('v5.8 language area is included after core app scripts and visible in the main navigation', () => {
  assert.match(html, /id="m-sprak"[^>]*>Språk</);
  assert.match(html, /sprak-v57\.js\?v=5\.8-/);
  assert.match(html, /FLASHCARDS_VERSION='5\.8'/);
});

test('all delayed page extensions keep the v5.8 release badge and document title', () => {
  const readFile = name => fs.readFileSync(path.join(repo, name), 'utf8');
  assert.match(readFile('index.html'), /<title>Plugga v5\.8/);
  assert.match(readFile('geografi/index.html'), /assets\/styles\.css\?v=5\.8-/);
  assert.match(readFile('flashcards-v48-stability.js'), /FLASHCARDS_VERSION = '5\.8'/);
  assert.match(readFile('flashcards-v55-tournament-status.js'), /FLASHCARDS_VERSION = '5\.8'/);
  assert.match(readFile('flashcards-v49-writing.js'), /const VERSION = '5\.8'/);
  assert.match(readFile('.github/workflows/ci.yml'), /node-version: 24/);
});

test('TXT importer accepts the requested Language 1#Language 2 format and strips its header', () => {
  const core = loadCore();
  const parsed = core.parseImport('Language 1#Language 2\napa#affe\nhund#Hund');
  assert.equal(parsed.words.length, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(parsed.words.map(w => [w.a,w.b]))), [['apa','affe'],['hund','Hund']]);
});

test('TXT importer supports Swedish headers, CRLF and alternative translations', () => {
  const core = loadCore();
  const parsed = core.parseImport('Språk 1#Språk 2\r\nkatt#Katze;die Katze\r\nhund#Hund');
  assert.equal(parsed.words.length, 2);
  assert.equal(parsed.words[0].b, 'Katze');
  assert.deepEqual(JSON.parse(JSON.stringify(parsed.words[0].aliases)), ['die Katze']);
});

test('JSON importer accepts words/cards and exported deck bundles', () => {
  const core = loadCore();
  const deck = core.parseImport(JSON.stringify({name:'French',language1:'Swedish',language2:'French',words:[{a:'hej',b:'bonjour'}]}));
  assert.equal(deck.words[0].b, 'bonjour');
  const bundle = core.parseImport(JSON.stringify({decks:[{name:'Spanish',language1:'Swedish',language2:'Spanish',words:[{a:'hej',b:'hola'}]}]}));
  assert.equal(bundle.decks.length, 1);
  assert.equal(bundle.decks[0].words[0].a, 'hej');
});

test('invalid language import fails with a useful validation error', () => {
  const core = loadCore();
  assert.throws(() => core.parseImport('this is not a word pair'), /Inga giltiga rader/);
  assert.throws(() => core.parseImport('{broken json'), /JSON-filen innehåller ett syntaxfel/);
});

test('speech score is normalized and handles partial or incorrect recognition', () => {
  const core = loadCore();
  assert.deepEqual(JSON.parse(JSON.stringify(core.scorePronunciation('Grüße', 'grüße'))), {score:100,exact:true});
  assert.ok(core.scorePronunciation('bonjour','bonjur').score >= 70);
  assert.ok(core.scorePronunciation('bonjour','ciao').score < 50);
});

test('language names map to usable speech recognition locales', () => {
  const core = loadCore();
  assert.equal(core.langTag('Tyska'), 'de-DE');
  assert.equal(core.langTag('French'), 'fr-FR');
  assert.equal(core.langTag('sv-SE'), 'sv-SE');
});

test('language multiplayer room accepts only known players and one answer per round', () => {
  const core = loadCore();
  const room = core.createRoomState('host','Värd');
  assert.equal(core.joinRoomState(room,'guest','Gäst'), true);
  assert.equal(core.joinRoomState(room,'guest','Gäst igen'), true);
  const round = core.beginRoomRound(room,{a:'apa',b:'Affe',aliases:['der Affe']},'a');
  assert.equal(round.prompt,'apa');
  assert.equal(core.submitRoomAnswer(room,'intruder','Affe').accepted,false);
  assert.equal(core.submitRoomAnswer(room,'guest','der Affe').correct,true);
  assert.equal(room.players.guest.score,1);
  assert.equal(core.submitRoomAnswer(room,'guest','Affe').reason,'already-answered');
  assert.equal(core.submitRoomAnswer(room,'host','hund').correct,false);
  const result = core.finishRoomRound(room);
  assert.equal(result.answer,'Affe');
  assert.equal(result.players.length,2);
  assert.equal(room.phase,'reveal');
});

test('language cloud sync is wired into account storage, profile export and cleanup', () => {
  const account = fs.readFileSync(path.join(repo,'konto.js'),'utf8');
  assert.match(account, /sprak-v57-decks/);
  assert.match(account, /sprak-v57-progress/);
  assert.match(account, /languageDecks/);
  assert.match(account, /languageProgress/);
  assert.match(html, /'sprak-v57-decks','sprak-v57-progress'/);
});

test('geography map is hidden before starting and change-settings restores the hidden setup state', () => {
  const css = fs.readFileSync(path.join(repo,'geografi/assets/styles.css'),'utf8');
  const app = fs.readFileSync(path.join(repo,'geografi/assets/app.js'),'utf8');
  assert.match(css, /#view-play:not\(\.is-running\) \.map-column\{display:none!important\}/);
  assert.match(app, /\$\('view-play'\)\.classList\.add\('is-running'\)/);
  assert.match(app, /\$\('view-play'\)\.classList\.remove\('is-running'\)/);
  assert.match(app, /change-solo.*is-running/s);
});


test('hangman letter bank supports non-Latin alphabets and accented letters', () => {
  const core = loadCore();
  assert.deepEqual(JSON.parse(JSON.stringify(core.languageLetterBank('Привет'))), Array.from('Привет'));
  assert.deepEqual(JSON.parse(JSON.stringify(core.languageLetterBank('مرحبا'))), Array.from('مرحبا'));
  assert.deepEqual(JSON.parse(JSON.stringify(core.languageLetterBank('你好'))), Array.from('你好'));
  assert.deepEqual(JSON.parse(JSON.stringify(core.languageLetterBank('été'))), ['é','t']);
});

test('Ord-race creates exactly three distinct translation lanes or refuses the round', () => {
  const core = loadCore();
  const words = [{id:'1',a:'apa',b:'Affe'},{id:'2',a:'hund',b:'Hund'},{id:'3',a:'katt',b:'Katze'},{id:'4',a:'apor',b:'Affe'}];
  const choices = core.distinctRaceChoices(words, words[0], () => 0.6);
  assert.equal(choices.length, 3);
  assert.equal(new Set(choices.map(w => core.norm(w.b))).size, 3);
  assert.equal(core.distinctRaceChoices(words.slice(0,2), words[0]).length, 0);
});

test('multiplayer public round state never leaks the answer before reveal', () => {
  const core = loadCore();
  const room = core.createRoomState('host','Värd');
  core.beginRoomRound(room,{a:'apa',b:'Affe'},'a');
  const playing = core.publicRoundData(room);
  assert.equal(playing.prompt, 'apa');
  assert.equal(Object.hasOwn(playing,'answer'), false);
  core.finishRoomRound(room);
  const reveal = core.publicRoundData(room);
  assert.equal(reveal.answer, 'Affe');
});

test('language multiplayer enforces the 20-player room limit', () => {
  const core = loadCore();
  const room = core.createRoomState('host','Värd');
  for (let i=1;i<20;i++) assert.equal(core.joinRoomState(room,'p'+i,'P'+i), true);
  assert.equal(Object.keys(room.players).length,20);
  assert.equal(core.joinRoomState(room,'overflow','För många'),false);
});

test('language multiplayer rejects blank answers and prevents scoring after the reveal', () => {
  const core = loadCore();
  const room = core.createRoomState('host','Värd');
  core.beginRoomRound(room,{a:'hej',b:'hello'},'a');
  assert.equal(core.submitRoomAnswer(room,'host',' ').reason,'empty');
  assert.equal(core.submitRoomAnswer(room,'host','hello').correct,true);
  core.finishRoomRound(room);
  assert.equal(core.submitRoomAnswer(room,'host','hello').reason,'no-round');
});

test('AI tutoring, browser speech recognition and multiplayer controls are visible in deck view', () => {
  assert.match(source, /data-action="tutor"/);
  assert.match(source, /data-action="pronunciation"/);
  assert.match(source, /data-action="multiplayer"/);
  assert.match(source, /window\.SpeechRecognition\|\|window\.webkitSpeechRecognition/);
  assert.match(source, /window\.api\(prompt,null,null,\{maxTokens:900\}\)/);
});

test('cross-device progress merge never decreases seen/correct/streak counters', () => {
  const account = fs.readFileSync(path.join(repo,'konto.js'),'utf8');
  assert.match(account, /seen: Math\.max\(l\.seen \|\| 0, c\.seen \|\| 0\)/);
  assert.match(account, /correct: Math\.max\(l\.correct \|\| 0, c\.correct \|\| 0\)/);
  assert.match(account, /streak: Math\.max\(l\.streak \|\| 0, c\.streak \|\| 0\)/);
});


test('language UI smoke test: manual deck creation, TXT import and all learning destinations render', async () => {
  const app = loadApp();
  assert.match(app.root.innerHTML, /Skapa språklista/);
  assert.match(app.root.innerHTML, /Importera TXT \/ JSON/);
  app.click('create');
  app.element('p57-name').value='Tyska kapitel 1';
  app.element('p57-lang1').value='Svenska';
  app.element('p57-lang2').value='Tyska';
  app.element('p57-words').value='apa#Affe\nhund#Hund\nkatt#Katze';
  app.click('save-deck',{id:''});
  assert.match(app.root.innerHTML,/Tyska kapitel 1/);
  assert.match(app.root.innerHTML,/data-action="multiplayer"/);
  const saved=JSON.parse(app.local.get('sprak-v57-decks'));
  assert.equal(saved[0].words.length,3);
  app.click('home');
  const file=app.element('p57-file');
  file.files=[{name:'franska.txt',text:async()=> 'Language 1#Language 2\nhej#bonjour\ntack#merci\nvatten#eau'}];
  await app.change(file);
  assert.match(app.root.innerHTML,/bonjour/);
  const all=JSON.parse(app.local.get('sprak-v57-decks'));
  const custom=all.find(d=>d.name==='franska');
  assert.ok(custom && custom.words.length===3);
  app.click('open-deck',{id:custom.id});
  for (const [action,label] of [['practice','Skriv översättningen'],['hangman','Gissa ordet'],['memory','Memory'],['race','Ord-race'],['pronunciation','Uttalsträning'],['tutor','AI-lärare'],['multiplayer','Språkduell']]) {
    app.click(action);
    assert.match(app.root.innerHTML,new RegExp(label));
    app.click('open-deck',{id:custom.id});
  }
});

const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  countWords, cleanConfig, validateEssay, normalizeReview
} = require('../flashcards-v49-writing.js');

const ROOT = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
let JSDOM;
const doms = [];
try { ({ JSDOM } = require('jsdom')); } catch (_) { JSDOM = null; }
after(() => doms.forEach(d => { try { d.window.close(); } catch (_) {} }));

function boot() {
  let html = read('index.html');
  const scripts = [...html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)]
    .map(m => m[1] ? (/^https?:/.test(m[1]) || /peerjs/.test(m[1]) ? '' : read(m[1].split('?')[0])) : m[2]);
  html = html.replace(/<script[\s\S]*?<\/script>/g, '');
  const dom = new JSDOM(html, {
    runScripts:'dangerously', pretendToBeVisual:true,
    url:'https://aldur13.github.io/Flashcards/'
  });
  doms.push(dom);
  const w = dom.window;
  w.confirm = () => true;
  w.Peer = class {
    constructor(id) { this.id=id; this.h={}; this.destroyed=false; }
    on(event, fn) { this.h[event]=fn; return this; }
    destroy() { this.destroyed=true; }
    reconnect() {}
  };
  const run = code => {
    const script=w.document.createElement('script');
    script.textContent=code;
    w.document.body.appendChild(script);
  };
  scripts.forEach(code => { if(code) run(code); });
  return w;
}
const fakeConn = () => ({
  open:true, sent:[], closed:false,
  send(message) { this.sent.push(message); },
  close() { this.closed=true; this.open=false; }
});

test('word counting handles Swedish text, hyphens and blank input', () => {
  assert.equal(countWords('   '),0);
  assert.equal(countWords('En liten text med självklart språk.'),6);
  assert.equal(countWords('AI-baserad bedömning och elevens text'),5);
  assert.equal(countWords('åäö Åland 123'),3);
});

test('writing config clamps limits and keeps rubric weights at 100', () => {
  const config=cleanConfig({
    topic:'Uppgift', minWords:-3, maxWords:100000,
    rubric:{content:60,argumentation:40,structure:-1}
  });
  assert.equal(config.minWords,0);
  assert.equal(config.maxWords,30000);
  assert.equal(Object.values(config.rubric).reduce((a,b)=>a+b,0),100);
  assert.ok(Object.values(config.rubric).every(v=>v>=0));
});

test('essay validation enforces min/max word count', () => {
  const config={minWords:3,maxWords:5};
  assert.equal(validateEssay('',config).ok,false);
  assert.equal(validateEssay('ett två',config).reason,'Du behöver minst 3 ord. Du har 2.');
  assert.equal(validateEssay('ett två tre fyra fem',config).ok,true);
  assert.equal(validateEssay('ett två tre fyra fem sex',config).ok,false);
});

test('review parser requires a bounded numeric score and accepts structured feedback', () => {
  const parsed=normalizeReview(JSON.stringify({
    score:88, categoryScores:{content:90}, strengths:['Tydlig tes'],
    weaknesses:['Ett påstående saknar stöd'], reasoning:'Bra resonemang.'
  }));
  assert.equal(parsed.score,88);
  assert.deepEqual(parsed.strengths,['Tydlig tes']);
  assert.throws(()=>normalizeReview('inte json'));
  assert.throws(()=>normalizeReview(JSON.stringify({score:'inte ett tal'})));
});

test('the app loads Writing mode under the v5.7 release and provides a standalone writing tab', {skip:!JSDOM}, async () => {
  const w=boot();
  await new Promise(resolve=>w.setTimeout(resolve,10));
  assert.equal(w.FLASHCARDS_VERSION,'5.7');
  assert.ok(w.document.getElementById('m-skriv'));
  assert.ok(w.document.getElementById('modSkriv'));
  assert.match(w.document.title,/v5\.7/);
  w.document.getElementById('m-skriv').click();
  assert.equal(w.document.getElementById('modSkriv').style.display,'block');
  assert.ok(w.document.getElementById('v49-topic'));
});

test('writing competition shows gray submission boxes, turns them green and unlocks live peer writing after submit', {skip:!JSDOM}, async () => {
  const w=boot();
  await new Promise(resolve=>w.setTimeout(resolve,10));
  w.eval("tSkapa({sek:0,rundor:1,max:4,kat:[],hostNamn:'Värd',writing:true,writingConfig:{topic:'En gemensam uppgift',minWords:1,maxWords:100,timeLimit:0,showSpectatorEssays:true}})");
  const first=fakeConn(), second=fakeConn();
  w.eval('tHostData')(first,{t:'join',namn:'Alma'});
  w.eval('tHostData')(second,{t:'join',namn:'Bo'});
  w.eval('T.peer.h.open()');
  assert.ok(w.document.getElementById('tStart'));
  w.document.getElementById('tStart').click();

  assert.equal(w.eval('T.fas'),'skriv');
  assert.equal(w.document.querySelectorAll('#v49-comp-status .v49-status.done').length,0);
  assert.equal(w.document.querySelectorAll('#v49-comp-status .v49-status').length,3);

  w.eval('tHostData')(first,{t:'writing-draft',text:'Almas första utkast'});
  w.eval('tHostData')(second,{t:'writing-draft',text:'Bos första utkast'});
  assert.equal(w.document.getElementById('v49-peer-watch').style.display,'none');

  const own=w.document.getElementById('v49-comp-editor');
  own.value='Värdens färdiga text.';
  own.dispatchEvent(new w.Event('input',{bubbles:true}));
  w.document.getElementById('v49-comp-submit').click();

  assert.equal(w.eval('T.writingSubmitted.h.text'),'Värdens färdiga text.');
  assert.equal(w.document.querySelectorAll('#v49-comp-status .v49-status.done').length,1);
  assert.match(w.document.getElementById('v49-peer-watch').textContent,/Alma/);
  assert.match(w.document.getElementById('v49-peer-watch').textContent,/Bo/);
  assert.match(w.document.getElementById('v49-peer-watch').textContent,/Almas första utkast/);

  w.eval('tHostData')(first,{t:'writing-submit',text:'Almas inlämnade text'});
  assert.equal(w.eval('T.writingSubmitted.p1.text'),'Almas inlämnade text');
  assert.equal(w.document.querySelectorAll('#v49-comp-status .v49-status.done').length,2);
  assert.ok(first.sent.some(m=>m.t==='writing-live-snapshot' && m.peers.some(p=>p.text==='Bos första utkast')));
  assert.ok(!second.sent.some(m=>m.t==='writing-live-update'),
    'a participant who has not submitted must not receive other participants’ drafts');

  w.eval('tHostData')(first,{t:'writing-submit',text:'En ändrad dubbelinlämning'});
  assert.equal(w.eval('T.writingSubmitted.p1.text'),'Almas inlämnade text',
    'the host rejects duplicate submissions and keeps the first accepted version');
});

test('spectators cannot submit and see writing only when both visibility switches are enabled', {skip:!JSDOM}, async () => {
  const w=boot();
  await new Promise(resolve=>w.setTimeout(resolve,10));
  w.eval("tSkapa({sek:0,rundor:1,max:4,kat:[],hostNamn:'Värd',writing:true,writingConfig:{topic:'Öppen uppgift',minWords:1,maxWords:100,showSpectatorEssays:true}})");
  const player=fakeConn();
  w.eval('tHostData')(player,{t:'join',namn:'Alma'});
  w.eval('T.peer.h.open()');
  w.eval('T.allowSpectators=true');
  w.document.getElementById('tStart').click();
  w.eval('tHostData')(player,{t:'writing-draft',text:'En första text'});
  const spectator=fakeConn();
  w.eval('tHostData')(spectator,{t:'spectate',namn:'Tittare'});
  assert.ok(spectator.sent.some(m=>m.t==='writing-spectator-start' && m.peers.some(p=>p.text==='En första text')));
  w.eval('tHostData')(spectator,{t:'writing-submit',text:'Otillåten text'});
  assert.equal(w.eval('Object.keys(T.writingSubmitted).length'),0);
  assert.equal(w.eval('T.writingDrafts.p1.text'),'En första text');
});

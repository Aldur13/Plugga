const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(ROOT, 'flashcards-v55-tournament-status.js'), 'utf8');
const page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

function harness() {
  const target = { innerHTML: '' };
  const sent = [];
  const context = {
    T: {
      roll:'host', fas:'runda', nr:2,
      roundPlayers:[{id:'h',namn:'Värd'},{id:'p1',namn:'Alva'},{id:'p2',namn:'Bo'}],
      svar:{h:'Ett svar',p1:'  ',p2:'Ett annat svar'}
    },
    document:{
      readyState:'complete', title:'',
      getElementById:id => id === 'tSvarProgress' ? target : null,
      addEventListener(){}
    },
    window:{},
    esc:value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])),
    tSpelare:() => [],
    tSand:message => sent.push(message)
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  return { context, target, sent };
}

test('v5.5 live progress is green only for received non-empty locked answers', () => {
  const h = harness();
  const rows = h.context.tProgressData();
  assert.deepEqual(rows.map(x => x.locked), [true, false, true]);
  h.context.tProgressRita(rows);
  assert.match(h.target.innerHTML, /Alva/);
  assert.match(h.target.innerHTML, /2 av 3 låsta/);
  assert.equal((h.target.innerHTML.match(/is-locked/g) || []).length, 2);
  assert.match(h.target.innerHTML, /Har inte låst in ett svar/);
});


test('team tiles stay gray until every teammate has approved the locked team answer', () => {
  const h = harness();
  h.context.T.format = '2v2';
  h.context.T.playerTeams = {h:'A', p1:'A', p2:'B'};
  h.context.T.teams = {A:{submitted:false}, B:{submitted:true}};
  let rows = h.context.tProgressData();
  assert.deepEqual(rows.map(x => x.locked), [false, false, true]);
  h.context.T.teams.A.submitted = true;
  rows = h.context.tProgressData();
  assert.deepEqual(rows.map(x => x.locked), [true, true, true]);
});

test('progress is broadcast from the host with the current round number', () => {
  const h = harness();
  h.context.tSkickaProgress();
  assert.equal(h.sent.length, 1);
  assert.equal(h.sent[0].t, 'progress');
  assert.equal(h.sent[0].nr, 2);
  assert.deepEqual(h.sent[0].players.map(x => x.locked), [true, false, true]);
});

test('the main page loads the status helper and carries progress through round and reconnect messages', () => {
  assert.match(page, /flashcards-v55-tournament-status\.js\?v=5\.8-/);
  assert.match(page, /players:T\.progressPlayers/);
  assert.match(page, /players:tProgressData\(\)/);
  assert.match(page, /tSkickaProgress\(\);tKollaKlar\(\)/);
  assert.match(page, /m\.t==='progress'/);
  assert.match(page, /id="tSvarProgress"/);
  assert.match(page, /\.t-progress-pill\.is-locked/);
});

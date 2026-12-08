const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');

function loadV58() {
  const appended = [];
  const document = {
    readyState:'complete', title:'',
    getElementById(){ return null; },
    createElement(tag){ return { tagName:tag, id:'', textContent:'', appendChild(){}, setAttribute(){}, classList:{add(){},remove(){},toggle(){}} }; },
    head:{appendChild(node){ appended.push(node); }},
    addEventListener(){}
  };
  const context = { document, console, Date, Math, JSON, Object, Array, String, Number, RegExp, Set, Map, Promise, setTimeout, clearTimeout };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(read('flashcards-v58-tavla.js'), context, {filename:'flashcards-v58-tavla.js'});
  return {api:context.PluggaV58,context,appended};
}

test('AI question rewrite validator accepts only a small, same-meaning, approved rewrite', () => {
  const {api}=loadV58();
  assert.equal(api.validateQuestionRewrite('Vilka två gaser bildas när vatten spjälkas?','Vätgas och syrgas','Vilka två gaser uppstår när vatten spjälkas?',true),true);
  assert.equal(api.validateQuestionRewrite('Vilka två gaser bildas när vatten spjälkas?','Vätgas och syrgas','Vilka tre gaser uppstår när vatten spjälkas?',true),false);
  assert.equal(api.validateQuestionRewrite('Vilken stad ligger nära Malmö?','Lund','Vilken stad ligger nära Göteborg?',true),false);
  assert.equal(api.validateQuestionRewrite('How many planets are there?','Eight','How many nine planets are there?',true),false);
  assert.equal(api.validateQuestionRewrite('Vilka två gaser bildas när vatten spjälkas?','Vätgas och syrgas','Vilka två gaser uppstår när vatten spjälkas?',false),false);
});

test('AI rewrite parser rejects malformed output and extracts a JSON object', () => {
  const {api}=loadV58();
  assert.equal(api.parseQuestionRewrite('inte json'),null);
  assert.deepEqual(JSON.parse(JSON.stringify(api.parseQuestionRewrite('```json\n{"acceptable":true,"question":"Förklara detta?"}\n```'))),{acceptable:true,question:'Förklara detta?'});
});

test('difficulty filtering is stable and has a safe fallback when a level has too few cards', () => {
  const {api}=loadV58();
  const cards=Array.from({length:12},(_,i)=>({id:String(i),q:'Fråga '+i+' med lite mer text',a:'Svar '.repeat(i+1)}));
  const easy=api.filterDifficulty(cards,'easy',3);
  const hard=api.filterDifficulty(cards,'challenge',3);
  assert.ok(easy.length>=3);
  assert.ok(hard.length>=3);
  assert.ok(api.difficultyScore(hard[hard.length-1])>=api.difficultyScore(easy[0]));
  assert.equal(api.filterDifficulty(cards.slice(0,2),'challenge',5).length,2);
});

test('daily shuffle gives the same question order for the same date and selected subjects', () => {
  const {api}=loadV58();
  const cards=Array.from({length:10},(_,i)=>({id:String(i)}));
  const first=api.seededShuffle(cards,'2026-12-08|geografi,biologi');
  const second=api.seededShuffle(cards,'2026-12-08|geografi,biologi');
  const other=api.seededShuffle(cards,'2026-12-09|geografi,biologi');
  assert.deepEqual(JSON.parse(JSON.stringify(first.map(x=>x.id))),JSON.parse(JSON.stringify(second.map(x=>x.id))));
  assert.notDeepEqual(first.map(x=>x.id),other.map(x=>x.id));
});

test('tournament bracket pairs seeded players and resolves a winner in each round', () => {
  const {api}=loadV58();
  const rounds=api.buildTournamentBracket([{namn:'A',summa:90},{namn:'B',summa:70},{namn:'C',summa:50},{namn:'D',summa:20}]);
  assert.equal(rounds.length,2);
  assert.equal(rounds[0].length,2);
  assert.equal(rounds[1][0].winner,'A');
});

test('v5.8 competition flow and all geography modes are included in the shipped page', () => {
  const html=read('index.html');
  const app=read('geografi/assets/app.js');
  const geo=read('geografi/index.html');
  assert.match(html,/flashcards-v58-tavla\.js\?v=5\.8-/);
  const addon=read('flashcards-v58-tavla.js');
  assert.match(addon,/id="v58-remix"/);
  assert.match(addon,/id="v58-daily"/);
  assert.match(addon,/question-vote/);
  assert.match(addon,/question-restored/);
  assert.match(addon,/poll\.votedByMe=true/);
  assert.match(addon,/Math\.ceil\(total\/2\)/);
  assert.match(app,/solo-game-mode/);
  assert.match(app,/multi-game-mode/);
  assert.match(app,/modeType==='survival'/);
  assert.match(app,/modeType==='endless'/);
  assert.match(app,/modeType==='timed'/);
  assert.match(geo,/value="survival"/);
  assert.match(geo,/value="endless"/);
  assert.match(geo,/value="timed"/);
});

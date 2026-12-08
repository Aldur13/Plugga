/* Plugga v5.8 – competition quality-of-life features.
   Built as a progressive extension: preserves the existing PeerJS/Supabase host-authoritative flow. */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const escHtml = value => typeof esc === 'function' ? esc(String(value == null ? '' : value)) : String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const DAY_KEY = () => { const d = new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'); };
  const old = {};
  ['tMeny','tInst','tSkapa','tStart','tNasta','tRundaVy','tHostData','tAktuellStatus','tKlientData','tResultat','tSlutHost','tSlutVy','tSand'].forEach(name => { try { old[name] = window[name] || eval(name); } catch (_) {} });

  function hash(text) {
    let value = 2166136261;
    for (let i=0;i<String(text).length;i++) { value ^= String(text).charCodeAt(i); value = Math.imul(value,16777619); }
    return value >>> 0;
  }
  function seededShuffle(items, seed) {
    let x = hash(seed || 'plugga-v58');
    const out = items.slice();
    for (let i=out.length-1;i>0;i--) {
      x = (Math.imul(x,1664525)+1013904223) >>> 0;
      const j = x % (i+1); [out[i],out[j]] = [out[j],out[i]];
    }
    return out;
  }
  function wordCount(value) { return (String(value||'').match(/[\p{L}\p{N}]+/gu)||[]).length; }
  function difficultyScore(card) {
    const q=wordCount(card&&card.q), a=wordCount(card&&card.a);
    const sentences=(String(card&&card.a||'').match(/[.!?]/g)||[]).length;
    return q*0.4+a*0.7+sentences*1.4+(card&&card.oppen?2:0);
  }
  function filterDifficulty(cards, level, rounds) {
    const source=(cards||[]).slice();
    if (!level || level==='mixed' || source.length<3) return source;
    const sorted=source.slice().sort((a,b)=>difficultyScore(a)-difficultyScore(b));
    const n=sorted.length, lo=Math.floor(n*0.25), hi=Math.ceil(n*0.75);
    let picked=level==='easy'?sorted.slice(0,hi):level==='challenge'?sorted.slice(lo):sorted.slice(lo,hi);
    if (picked.length<Math.min(+rounds||1,source.length)) picked=sorted;
    return picked;
  }
  function parseQuestionRewrite(raw) {
    let text=String(raw||'').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
    const start=text.indexOf('{'), end=text.lastIndexOf('}');
    if(start<0||end<=start)return null;
    try { const data=JSON.parse(text.slice(start,end+1)); return data&&typeof data==='object'?data:null; } catch (_) { return null; }
  }
  function validateQuestionRewrite(original, answer, candidate, accepted) {
    const q=String(original||'').trim(), next=String(candidate||'').trim();
    if(accepted!==true||next.length<12||next.length>320||/[<>`]/.test(next)||/https?:\/\//i.test(next))return false;
    if(next===q)return false;
    if(next.length<q.length*0.55||next.length>q.length*1.75)return false;
    const digits=s=>(String(s||'').match(/\d+(?:[.,]\d+)?/g)||[]).sort();
    const oldDigits=digits(q), newDigits=digits(next);
    if(oldDigits.join('|')!==newDigits.join('|'))return false;
    // Preserve written number words too (e.g. två must not silently become tre).
    const numberWords=s=>(String(s||'').toLocaleLowerCase('sv-SE').match(/\b(?:noll|en|ett|två|tre|fyra|fem|sex|sju|åtta|atta|nio|tio|elva|tolv|tretton|fjorton|femton|sexton|sjutton|arton|nitton|tjugo|trettio|fyrtio|femtio|sextio|sjuttio|åttio|nitti|nittio|hundra|tusen|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand)\b/g)||[]).sort();
    if(numberWords(q).join('|')!==numberWords(next).join('|'))return false;
    const questionWords=new Set(['vad','vem','vilka','vilket','vilken','var','när','hur','varför','beskriv','förklara','nämn','ange','what','who','which','where','when','why','how','describe','explain','name']);
    const namedTerms=s=>(String(s||'').match(/\b[A-ZÅÄÖ][\p{Ll}]{2,}\b/gu)||[]).map(x=>x.toLocaleLowerCase('sv-SE')).filter(x=>!questionWords.has(x)).sort();
    if(namedTerms(q).join('|')!==namedTerms(next).join('|'))return false;
    const tokens=s=>new Set((String(s||'').toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)||[]));
    const old=tokens(q+' '+String(answer||'')), fresh=tokens(next);
    const overlap=[...fresh].filter(word=>old.has(word)).length/Math.max(1,fresh.size);
    if(overlap<0.24)return false;
    return true;
  }
  function buildTournamentBracket(entries) {
    const ranked=(entries||[]).slice().sort((a,b)=>(+b.summa||0)-(+a.summa||0));
    if(ranked.length<2)return [];
    let size=1;while(size<ranked.length)size*=2;
    const seeds=ranked.concat(Array(Math.max(0,size-ranked.length)).fill(null));
    let round=[];
    for(let i=0;i<size/2;i++){
      const a=seeds[i], b=seeds[size-1-i];
      const winner=!a?b:!b?a:((+a.summa||0)>=(+b.summa||0)?a:b);
      round.push({a:a&&a.namn||'Frirond',b:b&&b.namn||'Frirond',winner:winner&&winner.namn||'—',bye:!a||!b});
    }
    const rounds=[round];
    while(round.length>1){
      const next=[];
      for(let i=0;i<round.length;i+=2){
        const a=round[i],b=round[i+1];
        if(!b){next.push({a:a.winner,b:'Frirond',winner:a.winner,bye:true});continue;}
        const rankA=ranked.findIndex(x=>x.namn===a.winner),rankB=ranked.findIndex(x=>x.namn===b.winner);
        next.push({a:a.winner,b:b.winner,winner:rankA<=rankB?a.winner:b.winner,bye:false});
      }
      rounds.push(next);round=next;
    }
    return rounds;
  }
  function saveDailyResult(tab) {
    if(!T||!T.dailyCompetition||!Array.isArray(tab))return;
    const ownName=T.v58PlayerName||((T.sp&&T.sp.h&&T.sp.h.namn)||'');
    const own=tab.find(x=>x.namn===ownName)||tab[0]||{};
    const record={day:DAY_KEY(),key:String(T.dailyKey||''),name:String(own.namn||'Spelare'),score:+own.summa||0,at:Date.now(),difficulty:T.difficulty||'mixed'};
    try{
      const all=JSON.parse(localStorage.getItem('plugga-v58-daily-results')||'[]').filter(x=>x&&x.day===record.day&&x.key===record.key);
      all.push(record);all.sort((a,b)=>b.score-a.score||a.at-b.at);
      localStorage.setItem('plugga-v58-daily-results',JSON.stringify(all.slice(0,10)));
    }catch(_){}
  }
  function readDailyResults() {
    try{return JSON.parse(localStorage.getItem('plugga-v58-daily-results')||'[]').filter(x=>x&&x.day===DAY_KEY());}catch(_){return[];}
  }
  function renderBracket(tab) {
    if(!T||!T.tournament||!Array.isArray(tab)||tab.length<2)return '';
    const rounds=buildTournamentBracket(tab);
    const labels=['Kvartsfinal','Semifinal','Final'];
    return `<section class="v58-bracket"><div class="v58-section-title">Turneringsträd <small>Resultatbaserat utslagsträd · matchpoäng avgör avancemang</small></div><div class="v58-bracket-grid">${rounds.map((round,i)=>`<div class="v58-bracket-round"><b>${labels[Math.max(0,labels.length-rounds.length+i)]||`Runda ${i+1}`}</b>${round.map(match=>`<div class="v58-bracket-match"><span>${escHtml(match.a)}</span><span>${escHtml(match.b)}</span><strong>Går vidare: ${escHtml(match.winner)}</strong></div>`).join('')}</div>`).join('')}</div><p class="v58-note">Det här utslagsträdet räknar fram matchernas avancemang från den avslutade tävlingens totalpoäng. Det startar inte separata omgångar med nya frågor.</p></section>`;
  }
  function injectStyles() {
    if($('v58-style'))return;
    const style=document.createElement('style');style.id='v58-style';style.textContent=`
      .v58-options{margin:10px 0;padding:10px;border:1px solid #d8d2c0;border-radius:10px;background:#fff9ed}
      .v58-options label{display:block;font-size:13px;margin:6px 0;color:#39362e}
      .v58-options select{display:block;width:100%;margin-top:4px;padding:8px;border:1px solid #c9c3b2;border-radius:8px;background:white;font:inherit}
      .v58-question-action{margin:8px 0;padding:10px;border-radius:9px;background:#f2efdf;border:1px solid #d9d0b4}
      .v58-question-action button{border:0;border-radius:8px;padding:8px 12px;background:#1b2a5b;color:white;font:inherit;cursor:pointer;margin:4px 5px 0 0}
      .v58-question-action button.secondary{background:#e5e0d1;color:#28261f}
      .v58-question-action small{display:block;color:#716b5c;margin-top:4px;line-height:1.45}
      .v58-leaderboard{margin:14px 0;padding:12px;border:1px solid #d8d2c0;border-radius:10px;background:#fffdf7}
      .v58-leader-row{display:grid;grid-template-columns:30px 1fr auto auto;gap:8px;align-items:center;padding:8px 5px;border-top:1px solid #e8e3d5;animation:v58-rise .38s ease both}
      .v58-leader-row:first-of-type{border-top:0}.v58-rank{font-weight:800;color:#8c805c}.v58-score{font-variant-numeric:tabular-nums;font-weight:800}.v58-move{font-size:11px;color:#527d54;min-width:28px;text-align:right}.v58-move.down{color:#ad6555}
      @keyframes v58-rise{from{opacity:.35;transform:translateY(7px)}to{opacity:1;transform:translateY(0)}}
      @media(prefers-reduced-motion:reduce){.v58-leader-row{animation:none}}
      .v58-bracket{margin:16px 0;padding:12px;border:1px solid #d8d2c0;border-radius:10px;background:#fffdf7}
      .v58-section-title{font-weight:800;margin-bottom:8px}.v58-section-title small{display:block;font-size:11px;font-weight:400;color:#746e60;margin-top:3px}
      .v58-bracket-grid{display:flex;gap:10px;overflow-x:auto;padding:5px 0 10px}.v58-bracket-round{min-width:170px;flex:1}.v58-bracket-round>b{font-size:12px;display:block;margin-bottom:7px}.v58-bracket-match{border:1px solid #e2dccb;border-radius:8px;padding:8px;margin:7px 0;font-size:12px;background:#fff}.v58-bracket-match span{display:block;padding:2px 0}.v58-bracket-match strong{display:block;color:#256a4c;margin-top:5px;font-size:11px}.v58-note{font-size:10px;color:#746e60;line-height:1.45;margin:7px 0 0}
      .v58-daily-board{margin:12px 0;padding:10px;border-radius:9px;background:#f3f0e5;font-size:12px}.v58-daily-board b{display:block;margin-bottom:5px}
      body.v41-dark .v58-options,body.v41-dark .v58-question-action,body.v41-dark .v58-leaderboard,body.v41-dark .v58-bracket,body.v41-dark .v58-daily-board{background:#283548;color:#f3f4f6;border-color:#526174}
      body.v41-dark .v58-options label,body.v41-dark .v58-note,body.v41-dark .v58-section-title small{color:#c3ccda}
    `;document.head.appendChild(style);
  }
  function attachRoundControls() {
    if(!T||T.fas!=='runda')return;
    const panel=$('modTavla')&&$('modTavla').querySelector('.panel');if(!panel)return;
    panel.querySelectorAll('.v58-question-action').forEach(n=>n.remove());
    if(T.roll==='host'&&T.questionChanged){
      const action=document.createElement('div');action.className='v58-question-action';action.innerHTML='<b>Frågevariant</b><small>AI:n har gjort en försiktig omformulering. Om den känns konstig kan du föreslå att återgå till originalfrågan.</small><button type="button" id="v58-appeal">Överklaga frågan</button>';
      const progress=$('tSvarProgress');if(progress&&progress.parentNode)progress.parentNode.insertBefore(action,progress.nextSibling);else panel.appendChild(action);
      $('v58-appeal').onclick=startAppeal;
    }
    if(T.questionAppeal&&T.questionAppeal.active)renderAppeal(T.questionAppeal);
  }
  function renderAppeal(data) {
    const panel=$('modTavla')&&$('modTavla').querySelector('.panel');if(!panel)return;
    let node=$('v58-appeal-vote');if(!node){node=document.createElement('div');node.id='v58-appeal-vote';node.className='v58-question-action';panel.appendChild(node);}
    const total=(data.eligible||[]).length, yes=(data.yes||[]).length, needed=Math.ceil(total/2);
    const mine=data.votedByMe===true;
    node.innerHTML=`<b>Omröstning: återgå till originalfrågan?</b><small>${yes} av ${total} ja · minst ${needed} ja krävs. Original: “${escHtml(data.original||'')}”</small>${mine?'<small>Din röst är registrerad.</small>':'<button type="button" id="v58-vote-yes">Ja, återställ</button><button type="button" class="secondary" id="v58-vote-no">Nej, behåll frågan</button>'}`;
    if($('v58-vote-yes'))$('v58-vote-yes').onclick=()=>sendVote(true);
    if($('v58-vote-no'))$('v58-vote-no').onclick=()=>sendVote(false);
  }
  function startAppeal() {
    if(!T||T.roll!=='host'||!T.questionChanged||T.fas!=='runda'||T.questionAppeal?.active)return;
    if(T.skickat)return;
    const eligible=tSpelare().map(p=>p.id);
    if(!eligible.includes('h'))eligible.unshift('h');
    T.questionAppeal={nr:T.nr,active:true,eligible,yes:[],no:[],startedAt:Date.now(),original:String(T.questionOriginalText||T.fragor[T.nr-1]?.q||''),votedByMe:false};
    T.appealRemaining=Math.max(1000,T.slut-Date.now());clearInterval(T.timer);
    tSand({t:'question-appeal',nr:T.nr,eligible,yes:[],no:[],original:T.questionAppeal.original,current:T.q.q});
    renderAppeal(T.questionAppeal);
    finishAppealIfReady();
    T.questionAppeal.timeout=setTimeout(()=>endAppeal(false),25000);
  }
  function sendVote(yes) {
    if(!T||!T.questionAppeal?.active||T.questionAppeal.votedByMe)return;
    T.questionAppeal.votedByMe=true;
    if(T.roll==='host'){const id='h',poll=T.questionAppeal;if(!poll.eligible.includes(id)||poll.yes.includes(id)||poll.no.includes(id))return;poll.votedByMe=true;if(yes)poll.yes.push(id);else poll.no.push(id);finishAppealIfReady();if(T.questionAppeal&&poll.yes.length+poll.no.length>=poll.eligible.length)endAppeal(false);return;}
    if(T.roll==='klient'&&T.conn&&T.conn.open)T.conn.send({t:'question-vote',nr:T.nr,vote:!!yes});
    renderAppeal(T.questionAppeal);
  }
  function finishAppealIfReady() {
    if(!T||!T.questionAppeal?.active)return;
    const poll=T.questionAppeal,needed=Math.ceil(poll.eligible.length/2);
    tSand({t:'question-appeal-update',nr:T.nr,eligible:poll.eligible,yes:poll.yes,no:poll.no,original:poll.original});
    if(poll.yes.length>=needed) {
      poll.active=false;clearTimeout(poll.timeout);
      T.q.q=poll.original;T.questionChanged=false;T.questionRestored=true;T.questionAppeal=null;
      T.slut=Date.now()+(T.appealRemaining||T.set.sek*1000);T.appealRemaining=null;
      tSand({t:'question-restored',nr:T.nr,tot:T.fragor.length,fraga:T.q.q,remaining:Math.max(1,Math.ceil((T.slut-Date.now())/1000))});
      tRundaVy(T.nr,T.fragor.length,T.q.q);tTimer();
    } else renderAppeal(poll);
  }
  function endAppeal(restored) {
    if(!T||!T.questionAppeal)return;
    const poll=T.questionAppeal;clearTimeout(poll.timeout);poll.active=false;
    T.questionAppeal=null;
    let remaining=1000;
    if(T.fas==='runda') { remaining=T.appealRemaining||1000;T.slut=Date.now()+remaining;T.appealRemaining=null;tTimer(); }
    tSand({t:'question-appeal-ended',nr:T.nr,restored:!!restored,yes:poll.yes.length,total:poll.eligible.length,remaining:Math.max(1,Math.ceil(remaining/1000))});
    const node=$('v58-appeal-vote');if(node)node.remove();
  }
  function receiveVote(c,m) {
    if(!T||T.roll!=='host'||!T.questionAppeal?.active||!c||!c._id||!m||m.nr!==T.nr)return;
    const poll=T.questionAppeal,id=c._id;
    if(!poll.eligible.includes(id)||poll.yes.includes(id)||poll.no.includes(id))return;
    if(m.vote===true)poll.yes.push(id);else if(m.vote===false)poll.no.push(id);else return;
    finishAppealIfReady();
    if(T.questionAppeal&&poll.yes.length+poll.no.length>=poll.eligible.length)endAppeal(false);
  }
  async function createQuestionVariant(original, answer) {
    if(typeof kampAI!=='function')return null;
    const prompt=`Du är en noggrann redaktör för en skolfråga. Föreslå EN mycket liten och tydlig omformulering av frågan så att den inte är ordagrant identisk, men fortfarande frågar efter exakt samma kunskap och har samma svar. Ändra inte fakta, personer, namn, platser, datum, tal, enheter, begrepp eller svårighetsgrad. Lägg inte till nya antaganden eller flera del-frågor. Om frågan inte går att förbättra utan risk för betydelseförändring, svara acceptable=false. Skriv naturlig, enkel svenska. Returnera ENDAST JSON: {"acceptable":true,"question":"..."} eller {"acceptable":false,"question":""}.\nORIGINAL FRÅGA: ${String(original).slice(0,300)}\nFACIT: ${String(answer).slice(0,1200)}`;
    try {
      const result=await kampAI(prompt);const parsed=parseQuestionRewrite(result&&result.text);
      if(!parsed||!validateQuestionRewrite(original,answer,parsed.question,parsed.acceptable))return null;
      return String(parsed.question).trim();
    } catch (_) { return null; }
  }
  function updateDailyAndDifficulty(set) {
    const daily=$('v58-daily')&&$('v58-daily').checked;
    set.dailyCompetition=!!daily;
    set.difficulty=$('v58-difficulty')?$('v58-difficulty').value:'mixed';
    set.questionRemix=!!($('v58-remix')&&$('v58-remix').checked);
    if(daily){set.rundor=5;set.v58DailyDate=DAY_KEY();}
  }

  if(typeof old.tMeny==='function')window.tMeny=function(){old.tMeny();injectStyles();const panel=$('modTavla')&&$('modTavla').querySelector('.panel');if(!panel||$('v58-daily-open'))return;panel.insertAdjacentHTML('beforeend','<div class="amne" id="v58-daily-open"><span class="an">Dagens tävling<span class="am">Fem frågor · dagens datumstyrda frågelista</span></span><span style="font-size:22px">›</span></div>');$('v58-daily-open').onclick=()=>{window.__pluggaV58Daily=true;tInst();};};

  if(typeof old.tInst==='function')window.tInst=function(){old.tInst();injectStyles();const panel=$('modTavla')&&$('modTavla').querySelector('.panel');if(!panel||$('v58-options'))return;const anchor=$('tErr');const box=document.createElement('div');box.id='v58-options';box.className='v58-options';box.innerHTML=`<b>Extra tävlingsinställningar</b><label>Svårighetsgrad<select id="v58-difficulty"><option value="mixed">Blandad</option><option value="easy">Lättare frågor</option><option value="normal">Medel</option><option value="challenge">Utmaning</option></select></label><label><input id="v58-remix" type="checkbox" checked> AI varierar frågorna lite (försiktigt)</label><label><input id="v58-daily" type="checkbox" ${window.__pluggaV58Daily?'checked':''}> Dagens tävling (samma datumstyrda urval)</label><small>Svårighetsgraden uppskattas från frågans och facits längd. AI-omformulering används bara när modellen kan behålla samma innebörd med hög säkerhet.</small>`;if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(box,anchor);else panel.appendChild(box);if(window.__pluggaV58Daily){$('v58-difficulty').value='mixed';$('v58-daily').checked=true;window.__pluggaV58Daily=false;}};

  if(typeof old.tSkapa==='function')window.tSkapa=function(set,forsok){updateDailyAndDifficulty(set);const result=old.tSkapa(set,forsok);if(T&&T.roll==='host'){T.dailyCompetition=!!set.dailyCompetition;T.dailyKey=DAY_KEY()+'|'+(set.kat||[]).slice().sort().join(',')+'|'+(set.difficulty||'mixed');T.difficulty=set.difficulty||'mixed';T.questionRemix=!!set.questionRemix;T.tournament=!!set.tournament;}return result;};

  if(typeof old.tStart==='function')window.tStart=function(){
    if(!T)return old.tStart();
    const set=T.set||{};T.dailyCompetition=!!set.dailyCompetition;T.dailyKey=T.dailyKey||DAY_KEY()+'|'+(set.kat||[]).slice().sort().join(',')+'|'+(set.difficulty||'mixed');T.difficulty=set.difficulty||'mixed';T.questionRemix=!!set.questionRemix;T.tournament=!!set.tournament;
    if(T.dailyCompetition)T.set.rundor=5;
    const original=window.gBland;
    window.gBland=function(cards){
      const filtered=filterDifficulty(cards,T.difficulty,T.set.rundor);
      return T.dailyCompetition?seededShuffle(filtered,T.dailyKey):original.call(this,filtered);
    };
    try{return old.tStart();}finally{window.gBland=original;}
  };

  if(typeof old.tNasta==='function')window.tNasta=function(){
    if(!T||T.roll!=='host'||!T.questionRemix||T._v58ChangingQuestion)return old.tNasta();
    old.tNasta();
    if(!T||T.fas!=='runda'||!T.q)return;
    const round=T.nr,originalQuestion=String(T.q.q||''),answer=String(T.q.a||'');
    T.q=Object.assign({},T.q);T.questionOriginalText=originalQuestion;T.questionChanged=false;T.questionAppeal=null;
    T.fas='forbereder';T._v58ChangingQuestion=true;clearInterval(T.timer);
    tPanel('<p class="q">Förbereder en liten frågevariation…</p><p style="font-size:13px;color:#6A6558">AI:n kontrollerar att frågan fortfarande betyder samma sak. Om den inte kan göra det används originalet.</p>');
    tSand({t:'question-preparing',nr:round});
    createQuestionVariant(originalQuestion,answer).then(variant=>{
      if(!T||T.roll!=='host'||T.nr!==round||T.fas!=='forbereder')return;
      T.q.q=variant||originalQuestion;T.questionChanged=!!variant;T._v58ChangingQuestion=false;T.fas='runda';T.skickat=false;
      T.slut=Date.now()+T.set.sek*1000;T.svar={};
      if(T.teams)Object.values(T.teams).forEach(team=>{team.text='';team.approvals={};team.submitted=false;});
      tSand({t:'question-update',nr:round,tot:T.fragor.length,fraga:T.q.q,original:originalQuestion,changed:!!variant,remaining:T.set.sek});
      tRundaVy(T.nr,T.fragor.length,T.q.q);tTimer();
    });
  };

  if(typeof old.tRundaVy==='function')window.tRundaVy=function(nr,tot,fraga){old.tRundaVy(nr,tot,fraga);attachRoundControls();};

  if(typeof old.tHostData==='function')window.tHostData=function(c,m){if(m&&m.t==='question-vote'){receiveVote(c,m);return;}return old.tHostData(c,m);};

  if(typeof old.tAktuellStatus==='function')window.tAktuellStatus=function(c){
    if(T&&T.fas==='forbereder')return {t:'question-preparing',nr:T.nr};
    const m=old.tAktuellStatus(c);
    if(m&&m.t==='runda'){m.questionOriginal=T.questionOriginalText||T.q?.q||'';m.questionChanged=!!T.questionChanged;if(T.questionAppeal?.active){m.questionAppeal={active:true,eligible:T.questionAppeal.eligible,yes:T.questionAppeal.yes,no:T.questionAppeal.no,original:T.questionAppeal.original,votedByMe:!!(c&&c._id&&(T.questionAppeal.yes.includes(c._id)||T.questionAppeal.no.includes(c._id)))};}}
    return m;
  };

  if(typeof old.tKlientData==='function')window.tKlientData=function(m){
    if(!T||!m)return;
    if(m.v58){T.dailyCompetition=!!m.v58.daily;T.dailyKey=String(m.v58.dailyKey||'');T.difficulty=String(m.v58.difficulty||'mixed');T.tournament=!!m.v58.tournament;}
    if((m.t==='valkommen'||m.t==='aterkommen')&&m.namn)T.v58PlayerName=String(m.namn);
    if(T.roll==='spectator'){
      if(m.t==='question-preparing'){const node=$('v41-ob-state');if(node)node.textContent='Värden förbereder frågan…';return;}
      if(m.t==='question-update'||m.t==='question-restored'){T.currentQuestion=String(m.fraga||'');const node=$('v41-ob-state');if(node)node.textContent='Aktuell fråga: '+T.currentQuestion;return;}
      return old.tKlientData(m);
    }
    if(m.t==='question-preparing'){T.fas='forbereder';clearInterval(T.timer);tPanel('<p class="q">Värden förbereder frågan…</p><p style="font-size:13px;color:#6A6558">Vänta ett ögonblick medan AI:n kontrollerar en försiktig omformulering.</p>');return;}
    if(m.t==='question-update'&&T.roll==='klient'&&m.nr===T.nr){T.fas='runda';T.questionOriginalText=String(m.original||'');T.questionChanged=!!m.changed;T.questionAppeal=null;T.slut=Date.now()+(+m.remaining||T.set?.sek||120)*1000;T.skickat=false;T.svarText='';T.svarDraft='';tRundaVy(T.nr,+m.tot||T.fragor?.length||1,String(m.fraga||''));tTimer();return;}
    if(m.t==='question-appeal'||m.t==='question-appeal-update'){
      if(m.nr!==T.nr)return;if(m.t==='question-appeal') {T.appealRemaining=Math.max(1000,(T.slut||Date.now()+30000)-Date.now());clearInterval(T.timer);}T.questionAppeal={active:true,eligible:m.eligible||[],yes:m.yes||[],no:m.no||[],original:String(m.original||''),votedByMe:!!T.questionAppeal?.votedByMe};renderAppeal(T.questionAppeal);return;
    }
    if(m.t==='question-restored'&&m.nr===T.nr){T.questionAppeal=null;T.questionChanged=false;T.questionOriginalText=String(m.fraga||'');T.appealRemaining=null;T.slut=Date.now()+(+m.remaining||30)*1000;const node=$('v58-appeal-vote');if(node)node.remove();tRundaVy(T.nr,+m.tot||T.fragor?.length||1,String(m.fraga||''));tTimer();return;}
    if(m.t==='question-appeal-ended'){T.questionAppeal=null;T.slut=Date.now()+(+m.remaining||Math.ceil((T.appealRemaining||1000)/1000))*1000;T.appealRemaining=null;clearInterval(T.timer);tTimer();const node=$('v58-appeal-vote');if(node)node.remove();return;}
    if(m.t==='runda'&&T.roll==='klient'){
      T.questionOriginalText=String(m.questionOriginal||m.fraga||'');T.questionChanged=!!m.questionChanged;
      if(m.questionAppeal)T.questionAppeal={...m.questionAppeal,votedByMe:false};
      const result=old.tKlientData(m);attachRoundControls();return result;
    }
    if(m.t==='slut'&&Array.isArray(m.tab)&&T.dailyCompetition)saveDailyResult(m.tab);
    return old.tKlientData(m);
  };

  let previousRanks=new Map();
  if(typeof old.tResultat==='function')window.tResultat=function(m,host){old.tResultat(m,host);injectStyles();const panel=$('modTavla')&&$('modTavla').querySelector('.panel');if(!panel||!Array.isArray(m.tab))return;const sorted=m.tab.slice().sort((a,b)=>(+b.summa||0)-(+a.summa||0));const rows=sorted.map((item,index)=>{const prior=previousRanks.get(item.namn);const delta=prior==null?0:prior-(index+1);const movement=delta>0?`▲${delta}`:delta<0?`▼${Math.abs(delta)}`:'·';return `<div class="v58-leader-row"><span class="v58-rank">${index+1}</span><b>${escHtml(item.namn)}</b><span class="v58-score">${(+item.summa||0).toLocaleString('sv-SE')} p</span><span class="v58-move ${delta<0?'down':''}">${movement}</span></div>`;}).join('');sorted.forEach((item,index)=>previousRanks.set(item.namn,index+1));const board=document.createElement('section');board.className='v58-leaderboard';board.innerHTML=`<div class="v58-section-title">Live-tabell <small>Poäng efter rundan · förändring i placering visas med pilar</small></div>${rows}`;panel.appendChild(board);};

  function appendDailyBoard() {
    if(!T||!T.dailyCompetition)return;
    const panel=$('modTavla')&&$('modTavla').querySelector('.panel');if(!panel)return;
    panel.querySelectorAll('.v58-daily-board').forEach(node=>node.remove());
    const rows=readDailyResults().filter(x=>x.key===T.dailyKey).slice(0,5).map((x,i)=>`<div>${i+1}. ${escHtml(x.name)} – ${x.score.toLocaleString('sv-SE')} p</div>`).join('');
    panel.insertAdjacentHTML('beforeend',`<div class="v58-daily-board"><b>Dagens tävling · lokal topplista på den här enheten</b>${rows||'Inga sparade resultat ännu.'}</div>`);
  }
  if(typeof old.tSlutHost==='function')window.tSlutHost=function(){if(T&&T.dailyCompetition)saveDailyResult(Object.values(T.tot||{}));old.tSlutHost();};

  if(typeof old.tSlutVy==='function')window.tSlutVy=function(tab){old.tSlutVy(tab);if(T&&T.tournament){const panel=$('modTavla')&&$('modTavla').querySelector('.panel');if(panel){panel.querySelectorAll('.v58-bracket').forEach(node=>node.remove());panel.insertAdjacentHTML('beforeend',renderBracket(tab));}}appendDailyBoard();};

  // Broadcast the feature flags in the normal host-authoritative packets.
  if(typeof old.tSand==='function')window.tSand=function(message){
    if(!T||!message)return old.tSand(message);
    const packet=Object.assign({},message,{v58:{daily:!!T.dailyCompetition,dailyKey:T.dailyKey||'',difficulty:T.difficulty||'mixed',tournament:!!T.tournament}});
    return old.tSand(packet);
  };

  injectStyles();
  window.PluggaV58 = {hash,seededShuffle,difficultyScore,filterDifficulty,parseQuestionRewrite,validateQuestionRewrite,buildTournamentBracket};
  window.FLASHCARDS_VERSION='5.8';
  const stamp=()=>{const badge=$('v41-badge');if(badge)badge.textContent='Plugga v5.8';document.title='Plugga v5.8 — plugga, tävla och skriv';};
  stamp();if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',stamp,{once:true});
})();

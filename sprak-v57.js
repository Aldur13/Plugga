/* Plugga v5.8 — language decks, AI tutor, speech practice and realtime language rooms. */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const profile = (() => { try { return localStorage.getItem('jk-profil') || ''; } catch (_) { return ''; } })();
  const suffix = profile ? ':' + profile : '';
  const DECKS_KEY = 'sprak-v57-decks' + suffix;
  const PROGRESS_KEY = 'sprak-v57-progress' + suffix;
  const LIMIT_WORDS = 200;
  const LIMIT_DECKS = 12;
  const MAX_DECK_STORAGE_CHARS = 180000;
  const LANG_CODES = {
    svenska:'sv-SE', swedish:'sv-SE', engelska:'en-US', english:'en-US', tyska:'de-DE', german:'de-DE',
    franska:'fr-FR', french:'fr-FR', spanska:'es-ES', spanish:'es-ES', italienska:'it-IT', italian:'it-IT',
    japanska:'ja-JP', japanese:'ja-JP', kinesiska:'zh-CN', chinese:'zh-CN', mandarin:'zh-CN',
    arabiska:'ar-SA', arabic:'ar-SA', ryska:'ru-RU', russian:'ru-RU', portugisiska:'pt-PT', portuguese:'pt-PT',
    nederländska:'nl-NL', dutch:'nl-NL', polska:'pl-PL', polish:'pl-PL', koreanska:'ko-KR', korean:'ko-KR',
    norska:'nb-NO', norwegian:'nb-NO', danska:'da-DK', danish:'da-DK', finska:'fi-FI', finnish:'fi-FI',
    turkiska:'tr-TR', turkish:'tr-TR', grekiska:'el-GR', greek:'el-GR', tjeckiska:'cs-CZ', czech:'cs-CZ',
    ungerska:'hu-HU', hungarian:'hu-HU', hebreiska:'he-IL', hebrew:'he-IL', hindi:'hi-IN', hindi_sprak:'hi-IN',
    vietnamesiska:'vi-VN', vietnamese:'vi-VN', thailändska:'th-TH', thai:'th-TH', indonesiska:'id-ID', indonesian:'id-ID',
    ukrainska:'uk-UA', ukrainian:'uk-UA', rumänska:'ro-RO', romanian:'ro-RO', kroatiska:'hr-HR', croatian:'hr-HR',
    serbiska:'sr-RS', serbian:'sr-RS', isländska:'is-IS', icelandic:'is-IS', estniska:'et-EE', estonian:'et-EE',
    lettiska:'lv-LV', latvian:'lv-LV', litauiska:'lt-LT', lithuanian:'lt-LT', slovakiska:'sk-SK', slovak:'sk-SK'
  };

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm = (v) => String(v == null ? '' : v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().replace(/[’`´]/g, "'").replace(/\s+/g, ' ').trim().replace(/[.!?;:,]+$/g, '');
  const id = () => 'd' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const now = () => new Date().toISOString();
  const langTag = (language) => LANG_CODES[norm(language)] || (/^[a-z]{2}([-_][A-Za-z]{2})?$/.test(String(language || '').trim()) ? String(language).replace('_','-') : 'en-US');
  const byTime = (a, b) => Date.parse(a && a.updatedAt || '') - Date.parse(b && b.updatedAt || '');

  function cleanWord(w) {
    if (!w || typeof w !== 'object') return null;
    const a = String(w.a ?? w.source ?? w.word ?? w.term ?? '').trim().slice(0, 120);
    const b = String(w.b ?? w.target ?? w.translation ?? w.meaning ?? '').trim().slice(0, 120);
    if (!a || !b) return null;
    const aliases = Array.isArray(w.aliases) ? w.aliases.map(x => String(x).trim().slice(0, 120)).filter(Boolean).slice(0, 5) : [];
    return { id: String(w.id || id()).slice(0, 40), a, b, aliases };
  }
  function cleanDeck(deck) {
    if (!deck || typeof deck !== 'object') return null;
    const words = (Array.isArray(deck.words) ? deck.words : []).map(cleanWord).filter(Boolean).slice(0, LIMIT_WORDS);
    const name = String(deck.name || 'Min ordlista').trim().slice(0, 60);
    const language1 = String(deck.language1 || 'Språk 1').trim().slice(0, 40);
    const language2 = String(deck.language2 || 'Språk 2').trim().slice(0, 40);
    if (!words.length) return null;
    return {
      id: String(deck.id || id()).slice(0, 48), name, language1, language2, words,
      createdAt: String(deck.createdAt || now()).slice(0, 40), updatedAt: String(deck.updatedAt || now()).slice(0, 40),
      deleted: deck.deleted === true
    };
  }

  function parseText(text) {
    const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/);
    const words = [];
    let language1 = '', language2 = '';
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line || line.startsWith('//')) continue;
      const parts = line.split('#');
      if (parts.length < 2) continue;
      const left = parts.shift().trim(), right = parts.join('#').trim();
      if (!left || !right) continue;
      if (/^language\s*1$/i.test(left) && /^language\s*2$/i.test(right)) continue;
      if (/^språk\s*1$/i.test(left) && /^språk\s*2$/i.test(right)) continue;
      if (!language1 && /^(språk|language)\s*1$/i.test(left)) language1 = left;
      const alternatives=right.split(';').map(x=>x.trim()).filter(Boolean);
      words.push({a:left,b:alternatives[0]||right,aliases:alternatives.slice(1)});
    }
    return { language1, language2, words };
  }

  function parseImport(raw) {
    const text = String(raw || '').trim();
    if (!text) throw new Error('Filen är tom.');
    let data;
    if (text[0] === '{' || text[0] === '[') {
      try { data = JSON.parse(text); } catch (e) { throw new Error('JSON-filen innehåller ett syntaxfel: ' + e.message); }
      if (Array.isArray(data)) data = { words: data };
      if (!data || typeof data !== 'object') throw new Error('JSON måste vara ett objekt eller en lista.');
      if (Array.isArray(data.decks)) {
        const decks=data.decks.map(x => ({name:x.name||'Importerad ordlista',language1:x.language1||'Språk 1',language2:x.language2||'Språk 2',words:(Array.isArray(x.words)?x.words:[]).map(cleanWord).filter(Boolean).slice(0,LIMIT_WORDS)})).filter(x=>x.words.length);
        if(!decks.length)throw new Error('Hittade inga giltiga ordlistor i JSON-filen.');
        return {decks};
      }
      const wordsRaw = data.words || data.cards || data.vocabulary || data.entries || [];
      if (!Array.isArray(wordsRaw)) throw new Error('JSON-fältet words/cards måste vara en lista.');
      const words = wordsRaw.map(cleanWord).filter(Boolean).slice(0, LIMIT_WORDS);
      if (!words.length) throw new Error('Hittade inga giltiga ord. Varje rad behöver två fält, till exempel a och b.');
      return {
        name: String(data.name || data.title || 'Importerad ordlista').slice(0, 60),
        language1: String(data.language1 || data.lang1 || data.sourceLanguage || 'Språk 1').slice(0, 40),
        language2: String(data.language2 || data.lang2 || data.targetLanguage || 'Språk 2').slice(0, 40),
        words
      };
    }
    const parsed = parseText(text);
    if (!parsed.words.length) throw new Error('Inga giltiga rader hittades. Använd formatet apa#affe, en rad per ord.');
    return {name:'Importerad ordlista',language1:parsed.language1 || 'Språk 1',language2:parsed.language2 || 'Språk 2',words:parsed.words.map(cleanWord).filter(Boolean).slice(0,LIMIT_WORDS)};
  }

  function languageLetterBank(answer) {
    return Array.from(new Set(Array.from(String(answer || '')).filter(ch => /\p{L}/u.test(ch))));
  }
  function distinctRaceChoices(words, target, random=Math.random) {
    if (!target || !Array.isArray(words)) return [];
    const seen = new Set([norm(target.b)]), choices = [];
    const candidates = words.filter(w => w && w.id !== target.id && norm(w.b) && !seen.has(norm(w.b))).slice().sort(() => random() - 0.5);
    for (const word of candidates) {
      const key = norm(word.b);
      if (!seen.has(key)) { seen.add(key); choices.push(word); if (choices.length === 2) break; }
    }
    if (choices.length !== 2) return [];
    return [target, ...choices].sort(() => random() - 0.5);
  }
  function publicRoundData(state) {
    const r = state && state.roundData;
    if (!r) return null;
    const safe = {id:r.id,prompt:r.prompt,direction:r.direction,promptLanguage:r.promptLanguage,targetLanguage:r.targetLanguage};
    if (state.phase === 'reveal') safe.answer = r.answer;
    return safe;
  }

  function scorePronunciation(expected, transcript) {
    const a = norm(expected), b = norm(transcript);
    if (!a || !b) return {score:0,exact:false};
    const row = Array.from({length:b.length+1},(_,i)=>i);
    for (let i=1;i<=a.length;i++) {
      let prev=row[0]; row[0]=i;
      for (let j=1;j<=b.length;j++) {
        const old=row[j]; row[j]=Math.min(row[j]+1,row[j-1]+1,prev+(a[i-1]===b[j-1]?0:1)); prev=old;
      }
    }
    const distance=row[b.length];
    return {score:Math.max(0,Math.round((1-distance/Math.max(a.length,b.length,1))*100)),exact:a===b};
  }

  /* Same host-authoritative scoring rules are used by the app and multiplayer tests. */
  function createRoomState(hostId, hostName) {
    return {players:{[hostId]:{id:hostId,name:String(hostName||'Värd').slice(0,18),score:0}},round:0,roundId:0,roundData:null,answers:{},phase:'lobby'};
  }
  function joinRoomState(state, playerId, playerName) {
    if (!state || !playerId || playerId=== 'undefined') return false;
    if (state.players[playerId]) return true;
    if (Object.keys(state.players).length>=20) return false;
    state.players[playerId]={id:playerId,name:String(playerName||'Spelare').slice(0,18),score:0};
    return true;
  }
  function beginRoomRound(state, word, direction) {
    if (!state || !word) throw new Error('Kan inte starta en tom runda.');
    state.round += 1; state.roundId += 1; state.phase='play'; state.answers={};
    state.roundData = {id:state.roundId, prompt:direction==='b' ? word.b : word.a, answer:direction==='b' ? word.a : word.b,
      aliases:direction==='b' ? [] : (word.aliases || []), direction};
    return {id:state.roundId,prompt:state.roundData.prompt,direction};
  }
  function submitRoomAnswer(state, playerId, value) {
    if (!state || state.phase!=='play' || !state.roundData) return {accepted:false,reason:'no-round'};
    if (!state.players[playerId]) return {accepted:false,reason:'not-player'};
    if (state.answers[playerId]) return {accepted:false,reason:'already-answered'};
    const submitted=String(value||'').trim().slice(0,160);
    if (!submitted) return {accepted:false,reason:'empty'};
    const correct=[state.roundData.answer].concat(state.roundData.aliases||[]).some(x=>norm(x)===norm(submitted));
    state.answers[playerId]={text:submitted,correct};
    if (correct) state.players[playerId].score += 1;
    return {accepted:true,correct,player:state.players[playerId],answered:Object.keys(state.answers).length};
  }
  function finishRoomRound(state) {
    if (!state || !state.roundData) return null;
    state.phase='reveal';
    return {answer:state.roundData.answer,players:Object.values(state.players).map(p=>({...p})),answers:Object.entries(state.answers).map(([playerId,a])=>({playerId,...a}))};
  }

  window.SprakV57Core = {norm,parseText,parseImport,scorePronunciation,langTag,cleanDeck,languageLetterBank,distinctRaceChoices,publicRoundData,createRoomState,joinRoomState,beginRoomRound,submitRoomAnswer,finishRoomRound};

  function readJSON(key, fallback) { try { const v=JSON.parse(localStorage.getItem(key)||'null'); return v==null?fallback:v; } catch (_) { return fallback; } }
  function getCustomDecks() { return readJSON(DECKS_KEY,[]).map(cleanDeck).filter(Boolean).filter(d=>!d.deleted).slice(0,LIMIT_DECKS); }
  function saveCustomDecks(decks) {
    const clean=(Array.isArray(decks)?decks:[]).map(cleanDeck).filter(Boolean).slice(0,LIMIT_DECKS);
    const totalWords=clean.reduce((sum,deck)=>sum+deck.words.length,0);
    if(totalWords>1200)throw new Error('Du kan spara högst 1 200 ord totalt i dina egna språklistor.');
    const serialized=JSON.stringify(clean);
    if(serialized.length>MAX_DECK_STORAGE_CHARS)throw new Error('Språklistorna är för stora för säker molnsynk. Dela upp dem i mindre listor eller ta bort några ord.');
    try { localStorage.setItem(DECKS_KEY,serialized); } catch (_) { throw new Error('Det finns inte tillräckligt med lagringsutrymme i webbläsaren.'); }
    if (typeof window.molnPush==='function') window.molnPush();
  }
  function getProgress() { return readJSON(PROGRESS_KEY,{}); }
  function saveProgress(progress) {
    try { localStorage.setItem(PROGRESS_KEY,JSON.stringify(progress)); } catch (_) {}
    if (typeof window.molnPush==='function') window.molnPush();
  }
  function touchProgress(deckId, correct, count=1) {
    const p=getProgress(), old=p[deckId]||{seen:0,correct:0,updatedAt:''};
    const n=Math.max(1,Math.min(200,Number(count)||1));
    old.seen=(old.seen||0)+n; if(correct)old.correct=(old.correct||0)+n; old.updatedAt=now(); p[deckId]=old; saveProgress(p);
  }
  function builtInDeck() {
    let words=[];
    try { if (typeof gAlla==='function') words=gAlla().map(w=>({id:'builtin-'+w.id,a:(w.sv||[])[0]||'',b:(w.de||[])[0]||'',aliases:(w.de||[]).slice(1)})).filter(w=>w.a&&w.b); } catch (_) {}
    return {id:'builtin-de-german',name:'Tyska – från boken',language1:'Svenska',language2:'Tyska',words,updatedAt:'2026-12-03T00:00:00.000Z',builtin:true};
  }
  function allDecks() { return [builtInDeck()].concat(getCustomDecks()); }
  let activeDeckId='builtin-de-german';
  let recognition=null;
  let currentGame=null;
  let multi=null;

  const STYLE = `
  #modSprak{color:var(--ink,#222)}#p57-root{display:grid;gap:12px}#p57-root .p57-card{background:#fff;border:1px solid #ded9cc;border-radius:14px;padding:16px;box-shadow:0 2px 8px #00000008}#p57-root h2,#p57-root h3{margin:0 0 8px}#p57-root .p57-muted{font-size:13px;color:#77716a;line-height:1.55;margin:4px 0 12px}#p57-root .p57-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}#p57-root button,#p57-root input,#p57-root select,#p57-root textarea{font:inherit}#p57-root button{min-height:40px;border:1px solid #c9c3b2;border-radius:10px;padding:8px 12px;background:#f8f6ef;color:#20232d;cursor:pointer}#p57-root button.primary{background:#c9f36a;border-color:#c9f36a;font-weight:700}#p57-root button.danger{border-color:#e4b7aa;color:#9e3f2a}#p57-root button:disabled{opacity:.5;cursor:not-allowed}#p57-root input,#p57-root select,#p57-root textarea{width:100%;border:1px solid #c9c3b2;border-radius:9px;padding:10px 11px;background:#fff;color:#20232d;min-height:42px}#p57-root textarea{min-height:170px;resize:vertical;line-height:1.5}#p57-root label{display:block;font-size:13px;font-weight:700;margin:10px 0 5px}#p57-root .p57-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}#p57-root .p57-deck{border:1px solid #e1ddcf;border-radius:12px;padding:13px;background:#fff;display:flex;flex-direction:column;gap:7px;min-width:0}#p57-root .p57-deck strong{overflow-wrap:anywhere}#p57-root .p57-tag{display:inline-flex;font-size:11px;padding:3px 7px;border-radius:20px;background:#edf0e7;color:#4f5c36}#p57-root .p57-word{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:7px 0}#p57-root .p57-word input{min-width:0}#p57-root .p57-actions{display:flex;flex-wrap:wrap;gap:7px;margin-top:12px}#p57-root .p57-game-word{font-size:clamp(24px,5vw,36px);font-weight:800;text-align:center;padding:18px 4px;overflow-wrap:anywhere}#p57-root .p57-letters{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}#p57-root .p57-letters button{padding:7px 0;min-width:0}#p57-root .p57-memory{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}#p57-root .p57-memory button{min-height:82px;white-space:normal;overflow-wrap:anywhere;font-weight:700}#p57-root .p57-memory button.matched{background:#dcefe1;border-color:#9dc9aa}#p57-root .p57-lanes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}#p57-root .p57-lane{min-height:116px!important;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:9px;background:repeating-linear-gradient(180deg,#313e53,#313e53 13px,#3e4c62 13px,#3e4c62 26px)!important;color:white!important;border:2px solid #71829b!important}#p57-root .p57-lane.selected{outline:3px solid #c9f36a}#p57-root .p57-ai-output{white-space:pre-wrap;line-height:1.6;background:#f8f6ef;border-radius:10px;padding:13px;min-height:60px}#p57-root .p57-status{font-size:13px;line-height:1.5;margin:8px 0;color:#526044}#p57-root .p57-score{font-size:22px;font-weight:800}#p57-root .p57-progress{font-size:12px;color:#726b60}#p57-root .p57-room-code{font-size:28px;letter-spacing:.18em;font-weight:800;text-align:center;padding:12px;background:#f1f3eb;border-radius:10px}
  @media(max-width:600px){#p57-root .p57-card{padding:12px}#p57-root .p57-grid{grid-template-columns:1fr}#p57-root .p57-word{grid-template-columns:1fr 1fr}#p57-root .p57-memory button{min-height:72px;font-size:12px}#p57-root .p57-letters{grid-template-columns:repeat(6,minmax(0,1fr))}#p57-root .p57-lane{min-height:130px!important;padding:5px!important;font-size:12px}#p57-root .p57-actions button{flex:1 1 120px}#p57-root .p57-room-code{font-size:24px}}
  `;
  if (!document.getElementById('p57-style')) { const style=document.createElement('style');style.id='p57-style';style.textContent=STYLE;document.head.appendChild(style); }

  function root(html) { if(recognition){try{recognition.abort();}catch(_){}recognition=null;} $('modSprak').innerHTML = `<div id="p57-root">${html}</div>`; }
  function topBack(title, subtitle) { return `<div class="p57-card"><div class="p57-row"><button data-action="home">← Språk</button><span class="p57-tag">Plugga v5.8</span></div><h2 style="margin-top:12px">${esc(title)}</h2>${subtitle?`<p class="p57-muted">${esc(subtitle)}</p>`:''}</div>`; }
  function renderHome() {
    const decks=allDecks(),custom=getCustomDecks(),progress=getProgress();
    root(`<section class="p57-card"><h2>Språk – bygg dina egna ordlistor</h2><p class="p57-muted">Skapa en lista manuellt eller importera TXT/JSON. Dina egna listor sparas på den här enheten. Logga in med Plugga-kontot för att synka dem mellan enheter.</p><div class="p57-row"><button class="primary" data-action="create">＋ Skapa språklista</button><button data-action="import">Importera TXT / JSON</button><button data-action="json-example">Visa JSON-format</button><input id="p57-file" type="file" accept=".txt,.json,text/plain,application/json" style="display:none"></div><div id="p57-import-status" class="p57-status" aria-live="polite"></div></section>
    <section class="p57-card"><h3>Dina språklistor</h3><div class="p57-grid">${decks.map(d=>{const p=progress[d.id]||{};return `<article class="p57-deck"><div class="p57-row"><strong>${esc(d.name)}</strong>${d.builtin?'<span class="p57-tag">Inbyggd</span>':'<span class="p57-tag">Egen lista</span>'}</div><div class="p57-muted">${esc(d.language1)} → ${esc(d.language2)} · ${d.words.length} ord</div><div class="p57-progress">${p.seen||0} tränade · ${p.correct||0} rätt</div><button class="primary" data-action="open-deck" data-id="${esc(d.id)}">Öppna lista →</button></article>`;}).join('')}</div>${custom.length?`<div class="p57-actions"><button data-action="export-all">Exportera alla egna listor</button></div>`:''}</section>
    <section class="p57-card"><h3>Synk mellan enheter</h3><p class="p57-muted">${typeof window.kontoInloggad==='function'&&window.kontoInloggad()?'Ditt konto är inloggat. Ändringar köas för molnsynk.':'Logga in via kontopanelen högst upp i Plugga för att synka egna språklistor och träningsresultat. Utan konto fungerar allt lokalt.'}</p><div class="p57-row"><button data-action="sync">Synka nu</button><button data-action="import-format">Visa importformat</button></div><div id="p57-sync-status" class="p57-status" aria-live="polite"></div></section>`);
  }

  function createView(deck) {
    const editing=!!deck;
    const rows=(deck?deck.words:[]).map(w=>`${w.a}#${w.b}`).join('\n');
    root(`${topBack(editing?'Redigera språklista':'Skapa språklista','Skriv en ord- och översättningspar per rad. Använd tecknet # mellan språken.')}
      <section class="p57-card"><label for="p57-name">Namn på listan</label><input id="p57-name" maxlength="60" value="${esc(deck?deck.name:'')}" placeholder="Exempel: Franska kapitel 1"><div class="p57-grid"><div><label for="p57-lang1">Språk 1</label><input id="p57-lang1" maxlength="40" value="${esc(deck?deck.language1:'Svenska')}" placeholder="Svenska"></div><div><label for="p57-lang2">Språk 2</label><input id="p57-lang2" maxlength="40" value="${esc(deck?deck.language2:'Franska')}" placeholder="Franska"></div></div><label for="p57-words">Ord och översättningar</label><textarea id="p57-words" spellcheck="false" placeholder="apa#affe&#10;hund#Hund&#10;katt#Katze">${esc(rows)}</textarea><p class="p57-muted">Exempel: <code>apa#affe</code>. En rad per ord. Om du vill kan du också skriva alternativa svar med semikolon i översättningen.</p><div class="p57-actions"><button class="primary" data-action="save-deck" data-id="${esc(deck?deck.id:'')}">Spara språklista</button><button data-action="cancel-edit">Avbryt</button></div><div id="p57-edit-error" class="p57-status" role="alert"></div></section>`);
  }

  function openDeck(deckId) {
    const deck=allDecks().find(d=>d.id===deckId);if(!deck)return renderHome();activeDeckId=deck.id;
    const p=getProgress()[deck.id]||{};
    root(`${topBack(deck.name,`${deck.language1} → ${deck.language2} · ${deck.words.length} ord och fraser`)}
      <section class="p57-card"><div class="p57-row"><span class="p57-tag">${esc(deck.language1)} → ${esc(deck.language2)}</span><span class="p57-tag">${deck.words.length} ord</span><span class="p57-progress">${p.correct||0}/${p.seen||0} rätt totalt</span></div><h3 style="margin-top:12px">Träna</h3><div class="p57-grid"><button class="primary" data-action="practice">✍️ Skriv översättningen</button><button data-action="hangman">🔤 Gissa ordet</button><button data-action="memory">🃏 Memory</button><button data-action="race">🏎️ Ord-race</button><button data-action="pronunciation">🎙️ Uttalsträning</button><button data-action="tutor">🤖 AI-lärare</button><button data-action="multiplayer">👥 Spela med andra</button></div></section>
      <section class="p57-card"><h3>Ordlistan</h3>${deck.words.slice(0,40).map(w=>`<div class="p57-word"><div>${esc(w.a)}</div><div><b>${esc(w.b)}</b></div></div>`).join('')}${deck.words.length>40?`<p class="p57-muted">Visar de första 40 av ${deck.words.length} orden.</p>`:''}<div class="p57-actions"><button data-action="add-word">＋ Lägg till ett ord</button><button data-action="export-deck">Exportera</button>${!deck.builtin?`<button data-action="edit-deck">Redigera</button><button class="danger" data-action="delete-deck">Ta bort listan</button>`:''}</div></section>`);
  }

  function addWordView() {
    const d=allDecks().find(x=>x.id===activeDeckId);if(!d)return renderHome();
    root(`${topBack('Lägg till ett ord',d.name)}<section class="p57-card"><div class="p57-grid"><div><label for="p57-add-a">${esc(d.language1)}</label><input id="p57-add-a" maxlength="120" placeholder="Nytt ord"></div><div><label for="p57-add-b">${esc(d.language2)}</label><input id="p57-add-b" maxlength="120" placeholder="Översättning"></div></div><div class="p57-actions"><button class="primary" data-action="append-word">Spara ord</button><button data-action="open-deck" data-id="${esc(d.id)}">Avbryt</button></div><div id="p57-edit-error" class="p57-status"></div></section>`);
  }

  function activeDeck() { return allDecks().find(d=>d.id===activeDeckId); }
  function updateDeck(updated) {
    const decks=readJSON(DECKS_KEY,[]).map(cleanDeck).filter(Boolean);
    const i=decks.findIndex(d=>d.id===updated.id);if(i>=0)decks[i]=updated;else decks.unshift(updated);
    if(decks.length>LIMIT_DECKS)throw new Error(`Du kan spara högst ${LIMIT_DECKS} egna listor.`);
    saveCustomDecks(decks);
  }

  function practice() {
    const d=activeDeck();if(!d)return renderHome();
    const words=d.words.slice().sort(()=>Math.random()-.5);currentGame={type:'practice',deckId:d.id,words,index:0,correct:0,wrong:[]};practiceQuestion();
  }
  function practiceQuestion() {
    const g=currentGame,d=activeDeck();if(!g||!d)return;
    if(g.index>=g.words.length){root(`${topBack('Övningen är klar',d.name)}<section class="p57-card"><div class="p57-score">${g.correct} / ${g.words.length} rätt</div><p class="p57-muted">${g.wrong.length} ord behöver mer träning.</p>${g.wrong.map(w=>`<div class="p57-word"><span>${esc(w.a)}</span><b>${esc(w.b)}</b></div>`).join('')}<button class="primary" data-action="open-deck" data-id="${esc(d.id)}">Till listan</button></section>`);return;}
    const w=g.words[g.index];root(`${topBack('Skriv översättningen',d.name)}<section class="p57-card"><div class="p57-progress">${g.index+1} / ${g.words.length}</div><div class="p57-game-word">${esc(w.a)}</div><label for="p57-answer">${esc(d.language2)}</label><input id="p57-answer" autocomplete="off" placeholder="Skriv översättningen"><div id="p57-answer-result" class="p57-status"></div><div class="p57-actions"><button class="primary" data-action="practice-check">Rätta</button><button data-action="practice-skip">Visa svar</button></div></section>`);
    const i=$('p57-answer');i.focus();i.addEventListener('keydown',e=>{if(e.key==='Enter')document.querySelector('[data-action="practice-check"]').click();});
  }

  function gameWord(deck) { return deck.words[Math.floor(Math.random()*deck.words.length)]; }
  function startHangman() {
    const d=activeDeck();if(!d||!d.words.length)return;
    currentGame={type:'hangman',deckId:d.id,word:gameWord(d),guessed:[],mistakes:0,max:7,done:false};renderHangman();
  }
  function renderHangman(message='') {
    const g=currentGame,d=activeDeck(),answer=g.word.b;
    const shown=Array.from(answer).map(ch=>/\p{L}|\p{N}/u.test(ch)?(g.guessed.some(x=>norm(x)===norm(ch))?ch:'_'):ch).join(' ');
    /* Derive playable letters from the answer, so Cyrillic, Greek, Arabic and CJK-adjacent words are not blocked by a Latin-only keyboard. */
    const alphabet=languageLetterBank(answer);
    const won=Array.from(answer).every(ch=>!/[\p{L}\p{N}]/u.test(ch)||g.guessed.some(x=>norm(x)===norm(ch)));
    const lost=g.mistakes>=g.max;g.done=won||lost;
    root(`${topBack('Gissa ordet',`${d.language1} → ${d.language2}`)}<section class="p57-card"><div class="p57-muted">Översätt ordet: <b>${esc(g.word.a)}</b></div><div class="p57-game-word" aria-live="polite">${esc(shown)}</div><div class="p57-status">Fel: ${g.mistakes}/${g.max} ${message?' · '+esc(message):''}</div><div class="p57-letters">${alphabet.map(ch=>`<button data-letter="${ch}" ${g.done||g.guessed.includes(ch)?'disabled':''}>${ch}</button>`).join('')}</div>${g.done?`<p class="p57-status">${won?'Rätt!':'Nästan! Rätt svar är '+esc(answer)}.</p><button class="primary" data-action="hangman-next">Nästa ord</button>`:''}</section>`);
  }

  function startMemory() {
    const d=activeDeck();if(!d||!d.words.length)return;
    const pairs=d.words.slice().sort(()=>Math.random()-.5).slice(0,Math.min(6,d.words.length));
    const cards=[];pairs.forEach((w,i)=>{cards.push({pair:i,text:w.a});cards.push({pair:i,text:w.b});});
    cards.sort(()=>Math.random()-.5);
    currentGame={type:'memory',deckId:d.id,cards,flipped:[],matched:[],moves:0,lock:false};renderMemory();
  }
  function renderMemory() {
    const g=currentGame,d=activeDeck();if(!g)return;
    if(g.matched.length===g.cards.length/2&&!g.completeRecorded){g.completeRecorded=true;touchProgress(g.deckId,true,g.cards.length/2);}
    root(`${topBack('Memory',d.name)}<section class="p57-card"><p class="p57-muted">Vänd två kort och matcha ordet med översättningen.</p><div class="p57-progress">Drag: ${g.moves} · Par: ${g.matched.length}/${g.cards.length/2}</div><div class="p57-memory">${g.cards.map((c,i)=>`<button data-card="${i}" class="${g.matched.includes(i)?'matched':''}" ${g.matched.includes(i)||g.flipped.includes(i)?'disabled':''}>${g.matched.includes(i)||g.flipped.includes(i)?esc(c.text):'?'}</button>`).join('')}</div>${g.matched.length===g.cards.length/2?'<p class="p57-status">Alla par hittade!</p><button class="primary" data-action="memory-again">Spela igen</button>':''}</section>`);
  }

  function startRace() {
    const d=activeDeck();if(!d)return renderHome();
    const unique=new Set(d.words.map(w=>norm(w.b)));
    if(unique.size<3){root(`${topBack('Ord-race','Det behövs tre olika översättningar.') }<section class="p57-card"><p class="p57-muted">Lägg till minst tre ord med olika översättningar för att spela Ord-race.</p><button data-action="open-deck" data-id="${esc(d.id)}">Tillbaka</button></section>`);return;}
    currentGame={type:'race',deckId:d.id,score:0,lives:3,speed:1,streak:0,round:0,done:false};raceQuestion();
  }
  function raceQuestion() {
    const g=currentGame,d=activeDeck();if(!g||g.done)return;
    g.round++;g.word=gameWord(d);
    g.options=distinctRaceChoices(d.words,g.word);
    if(g.options.length!==3){g.done=true;return renderRace('Ord-race behöver minst tre unika översättningar.');}
    renderRace();
  }
  function renderRace(message='') {
    const g=currentGame,d=activeDeck();
    root(`${topBack('Ord-race',`${d.language1} → ${d.language2}`)}<section class="p57-card"><div class="p57-row" style="justify-content:space-between"><span class="p57-score">${g.score} p</span><span>❤️ ${g.lives} · ⚡ ${g.speed.toFixed(1)}x · 🔥 ${g.streak}</span></div><div class="p57-game-word">${esc(g.word.a)}</div><p class="p57-muted" style="text-align:center">Byt fil till rätt översättning. Välj den körbana som visar rätt ord!</p><div class="p57-lanes">${g.options.map((w,i)=>`<button class="p57-lane" data-lane="${i}"><span>🚗</span><b>${esc(w.b)}</b><small>FIL ${i+1}</small></button>`).join('')}</div><div class="p57-status" aria-live="polite">${esc(message||'Rätt svar ökar farten. Tre liv!')}</div>${g.lives<=0?'<button class="primary" data-action="race-again">Försök igen</button>':''}</section>`);
  }

  function pronunciationView() {
    const d=activeDeck();if(!d)return;
    const w=gameWord(d);currentGame={type:'pronunciation',deckId:d.id,word:w};
    const supported=!!(window.SpeechRecognition||window.webkitSpeechRecognition);
    root(`${topBack('Uttalsträning',`Säg översättningen på ${d.language2}.`)}<section class="p57-card"><div class="p57-muted">Översätt först i huvudet:</div><div class="p57-game-word">${esc(w.a)}</div><p class="p57-muted">Lyssna på exemplet och försök sedan säga ordet. Resultatet bygger på hur webbläsarens taligenkänning skriver ned det du säger – det är inte en exakt fonetisk bedömning.</p><div class="p57-row"><button data-action="pronounce-listen">🔊 Lyssna</button><button class="primary" data-action="pronounce-record" ${supported?'':'disabled'}>🎙️ Spela in uttal</button></div><div id="p57-pronunciation-result" class="p57-status" aria-live="polite">${supported?'Webbläsarens taligenkänning verkar finnas. Mikrofonbehörighet kan behövas.':'Taligenkänning stöds inte i den här webbläsaren. Prova Chrome eller använd Lyssna för att höra uttalet.'}</div><div class="p57-actions"><button data-action="pronunciation-next">Nästa ord</button></div><p class="p57-muted">Din röstinspelning sparas inte i Plugga. Webbläsarens taligenkänning kan använda en extern taligenkänningstjänst beroende på webbläsare.</p></section>`);
  }

  async function tutorView() {
    const d=activeDeck();if(!d)return;
    const w=gameWord(d);currentGame={type:'tutor',deckId:d.id,word:w};
    root(`${topBack('AI-lärare',`Personlig hjälp med ${d.language2}, med orden från ${d.name}.`)}<section class="p57-card"><div class="p57-muted">Dagens ord:</div><div class="p57-game-word">${esc(w.a)} → ${esc(w.b)}</div><label for="p57-tutor-question">Vad vill du förstå eller träna på?</label><textarea id="p57-tutor-question" style="min-height:90px" placeholder="Exempel: Förklara varför det heter der Fisch och ge mig ett enkelt exempel."></textarea><div class="p57-actions"><button class="primary" data-action="tutor-ask">Fråga AI-läraren</button><button data-action="tutor-example">Skapa en minilektion</button></div><div id="p57-tutor-output" class="p57-ai-output" aria-live="polite">Skriv en fråga eller skapa en minilektion. AI-funktionen använder samma AI-leverantör och nyckel som Plugga-fliken.</div></section>`);
  }
  async function askTutor(isLesson) {
    const d=activeDeck(),w=currentGame&&currentGame.word;const out=$('p57-tutor-output');if(!d||!out)return;
    const question=isLesson?`Skapa en kort minilektion med 5 övningsuppgifter baserade på den här ordlistan: ${d.words.slice(0,20).map(x=>x.a+' = '+x.b).join('; ')}`:($('p57-tutor-question').value.trim()||'Förklara detta ord och ge ett exempel.');
    out.textContent='AI-läraren förbereder en förklaring…';
    try {
      if(typeof window.api!=='function')throw new Error('AI-funktionen är inte tillgänglig. Öppna AI-fliken i Plugga.');
      const prompt=`Du är en vänlig och pedagogisk språklärare. Eleven lär sig ${d.language2} med ${d.language1} som förstaspråk. Förklara på enkel svenska på högstadienivå. Var korrekt och hitta inte på grammatikregler. Ge korta tydliga exempel, peka ut vanliga misstag och ge en liten uppgift där eleven får prova själv. Ordlista: ${d.words.slice(0,50).map(x=>x.a+' = '+x.b).join('; ')}. Aktuellt ord: ${w.a} = ${w.b}. Elevens önskemål: ${question}. Strukturera med rubrikerna Förklaring, Exempel, Testa själv. Avslöja inte svaret på testuppgiften direkt.`;
      const answer=await window.api(prompt,null,null,{maxTokens:900});out.textContent=answer;
    } catch(e) { out.textContent='AI-läraren kunde inte svara: '+(e.message||'Okänt fel')+'\n\nKontrollera att du har valt och sparat en fungerande AI-nyckel under Plugga → AI.'; }
  }

  function mpView() {
    const d=activeDeck();if(!d)return;
    root(`${topBack('Språkduell',`Spela en live-ordduell med upp till 20 personer. Alla behöver en internetanslutning och tillgång till samma Plugga-webbplats.`)}<section class="p57-card"><h3>Skapa ett rum</h3><label for="p57-mp-name">Ditt namn</label><input id="p57-mp-name" maxlength="18" value="Spelare" placeholder="Ditt namn"><div class="p57-actions"><button class="primary" data-action="mp-host">Skapa spelkod</button></div><hr style="border:0;border-top:1px solid #e5e0d5;margin:18px 0"><h3>Gå med i ett rum</h3><label for="p57-mp-code">Spelkod</label><input id="p57-mp-code" maxlength="6" placeholder="ABCDEF" autocapitalize="characters"><div class="p57-actions"><button data-action="mp-join">Gå med</button></div><div id="p57-mp-status" class="p57-status" aria-live="polite">Språkduellen använder Supabase Realtime som redan är kopplat till Plugga. Inget separat konto behövs för att gå med.</div></section>`);
  }
  function mpStatus(msg) { const el=$('p57-mp-status');if(el)el.textContent=msg; }
  function mpRender() {
    if(!multi)return;
    const host=multi.role==='host',players=Object.values(multi.state.players||{});
    const round=multi.state.roundData;
    root(`${topBack('Språkduell',host?'Du är värd för rummet.':'Du spelar i en språkduell.') }<section class="p57-card"><div class="p57-room-code">${esc(multi.code)}</div><p class="p57-muted" style="text-align:center">Dela spelkoden med dina vänner.</p><h3>Spelare (${players.length}/20)</h3>${players.map(p=>`<div class="p57-row" style="justify-content:space-between;padding:7px 0;border-bottom:1px solid #eee"><span>${esc(p.name)}</span><b>${p.score} p</b></div>`).join('')}${multi.state.phase==='lobby'?`<p class="p57-muted">${host?'Starta när alla har anslutit.':'Väntar på att värden startar.'}</p>${host?'<button class="primary" data-action="mp-start">Starta första rundan</button>':''}`:''}${round&&multi.state.phase==='play'?`<div class="p57-muted">${esc(round.promptLanguage||'Ord')} → ${esc(round.targetLanguage||'översättning')}</div><div class="p57-game-word">${esc(round.prompt)}</div><label for="p57-mp-answer">Skriv på ${esc(round.targetLanguage||'målspråket')}</label><input id="p57-mp-answer" maxlength="160" ${multi.state.answers[multi.playerId]?'disabled':''} placeholder="Ditt svar"><div class="p57-actions"><button class="primary" data-action="mp-submit" ${multi.state.answers[multi.playerId]?'disabled':''}>Lås svar</button>${host?'<button data-action="mp-finish">Avsluta rundan</button>':''}</div><p class="p57-muted">${Object.keys(multi.state.answers).length} / ${players.length} har svarat.</p>`:''}${multi.state.phase==='reveal'?`<p class="p57-game-word">${esc(multi.lastAnswer||'')}</p><p class="p57-muted">Rätt svar: ${esc(round?round.answer:'')}</p>${host?'<button class="primary" data-action="mp-next">Nästa runda</button><button data-action="mp-end">Avsluta match</button>':''}`:''}<div class="p57-actions"><button class="danger" data-action="mp-leave">Lämna rummet</button></div><div id="p57-mp-status" class="p57-status" aria-live="polite">Ansluten med ${players.length} spelare.</div></section>`);
  }

  function mpClient() {
    if(multi&&multi.client)return multi.client;
    const config=window.FLASHCARDS_SUPABASE_CONFIG;
    if(!config||!config.url||!config.key||!window.supabase||typeof window.supabase.createClient!=='function')throw new Error('Supabase Realtime är inte tillgängligt. Kontrollera nätet och att Supabase-biblioteket laddats.');
    return window.supabase.createClient(config.url,config.key,{auth:{persistSession:false,autoRefreshToken:false},realtime:{params:{eventsPerSecond:20}}});
  }
  async function waitForSupabase() {
    const start=Date.now();while(Date.now()-start<7000){if(window.supabase&&typeof window.supabase.createClient==='function')return;await new Promise(r=>setTimeout(r,150));}
    throw new Error('Supabase-biblioteket kunde inte laddas. Kontrollera internetanslutningen.');
  }
  function sendMp(event,payload) { if(!multi||!multi.channel)return Promise.resolve();return multi.channel.send({type:'broadcast',event,payload}); }
  function mpBroadcastState() {
    if(!multi||multi.role!=='host')return;
    const safeRound=publicRoundData(multi.state);
    const safeAnswers={};Object.keys(multi.state.answers||{}).forEach(pid=>{safeAnswers[pid]={correct:!!multi.state.answers[pid].correct};});
    sendMp('room-state',{code:multi.code,players:Object.values(multi.state.players),phase:multi.state.phase,round:multi.state.round,roundData:safeRound,answers:safeAnswers});
  }
  async function hostRoom() {
    const d=activeDeck();if(!d||d.words.length<3)return mpStatus('Lägg till minst tre ord i ordlistan innan du skapar ett rum.');
    try {
      mpStatus('Ansluter till speltjänsten…');await waitForSupabase();
      const client=mpClient(),code=Array.from({length:6},()=> 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random()*32)]).join('');
      const playerId=id(),name=($('p57-mp-name').value.trim()||'Värd').slice(0,18),state=createRoomState(playerId,name);
      multi={role:'host',client,channel:null,code,playerId,name,deck:d,state,lastAnswer:'',timer:null};
      const channel=client.channel('sprak-v57-'+code,{config:{broadcast:{self:false}}});multi.channel=channel;
      channel.on('broadcast',{event:'join'},({payload})=>{
        if(!payload||!multi||multi.role!=='host'||typeof payload.playerId!=='string')return;
        if(joinRoomState(multi.state,payload.playerId,payload.name)){mpBroadcastState();mpRender();}
      });
      channel.on('broadcast',{event:'answer'},({payload})=>{
        if(!payload||!multi||multi.role!=='host')return;
        const result=submitRoomAnswer(multi.state,payload.playerId,payload.answer);
        if(result.accepted){sendMp('answer-status',{playerId:payload.playerId,correct:result.correct,players:Object.values(multi.state.players),answered:result.answered});mpBroadcastState();if(result.answered>=Object.keys(multi.state.players).length)endMpRound();}
      });
      channel.subscribe(status=>{if(status==='SUBSCRIBED'){mpStatus('Rummet är öppet. Dela koden!');mpBroadcastState();mpRender();}else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT')mpStatus('Kunde inte öppna rummet. Försök igen.');});
    } catch(e){mpStatus(e.message||'Kunde inte skapa rum.');multi=null;}
  }
  async function joinRoom() {
    const d=activeDeck(),code=String($('p57-mp-code').value||'').toUpperCase().replace(/[^A-Z2-9]/g,'').slice(0,6),name=($('p57-mp-name').value.trim()||'Spelare').slice(0,18);
    if(code.length!==6)return mpStatus('Skriv en spelkod med sex tecken.');
    try {
      mpStatus('Ansluter till rummet…');await waitForSupabase();const client=mpClient(),playerId=id();
      multi={role:'guest',client,channel:null,code,playerId,name,deck:d,state:createRoomState('waiting-host','Värd'),lastAnswer:'',timer:null,gotRoomState:false};
      const channel=client.channel('sprak-v57-'+code,{config:{broadcast:{self:false}}});multi.channel=channel;
      channel.on('broadcast',{event:'room-state'},({payload})=>{
        if(!payload||!multi)return;
        multi.gotRoomState=true;clearTimeout(multi.joinTimer);
        multi.state.players={};(payload.players||[]).forEach(p=>{if(p&&p.id)multi.state.players[p.id]={id:p.id,name:String(p.name||'Spelare'),score:+p.score||0};});
        multi.state.phase=payload.phase;multi.state.round=payload.round;multi.state.roundData=payload.roundData||null;multi.lastAnswer=multi.state.phase==='reveal'?(multi.state.roundData&&multi.state.roundData.answer||''):'';multi.state.answers={};
        if(multi.state.roundData&&payload.answers)multi.state.answers=payload.answers;
        mpRender();
      });
      channel.on('broadcast',{event:'round-reveal'},({payload})=>{if(!multi||!payload)return;multi.state.phase='reveal';multi.lastAnswer=payload.answer||'';multi.state.roundData=payload.roundData||multi.state.roundData;multi.state.players={};(payload.players||[]).forEach(p=>multi.state.players[p.id]=p);mpRender();});
      channel.on('broadcast',{event:'answer-status'},({payload})=>{if(!multi||!payload)return;const s=$('p57-mp-status');if(s&&payload.playerId===multi.playerId)s.textContent=payload.correct?'Rätt svar! +1 poäng.':'Inte riktigt – vänta på rundans slut.';});
      channel.on('broadcast',{event:'room-ended'},()=>{if(!multi)return;mpStatus('Matchen avslutades av värden.');});
      channel.subscribe(status=>{if(status==='SUBSCRIBED'){sendMp('join',{playerId,name});mpStatus('Anslutningsförfrågan skickad. Väntar på värden…');multi.joinTimer=setTimeout(()=>{if(multi&&multi.role==='guest'&&!multi.gotRoomState)mpStatus('Ingen värd svarade. Kontrollera koden och att värden fortfarande är kvar i rummet.');},9000);}else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT')mpStatus('Rummet hittades inte eller anslutningen misslyckades.');});
    }catch(e){mpStatus(e.message||'Kunde inte gå med.');multi=null;}
  }
  function startMpRound() {
    if(!multi||multi.role!=='host')return;
    const w=gameWord(multi.deck),direction=Math.random()<.5?'a':'b';
    const round=beginRoomRound(multi.state,w,direction);multi.lastAnswer='';
    multi.state.roundData.promptLanguage=direction==='b'?multi.deck.language2:multi.deck.language1;
    multi.state.roundData.targetLanguage=direction==='b'?multi.deck.language1:multi.deck.language2;
    /* The answer stays in the host's local state until the round ends. */
    sendMp('room-state',{code:multi.code,players:Object.values(multi.state.players),phase:'play',round:multi.state.round,roundData:publicRoundData(multi.state),answers:{}});
    mpRender();clearTimeout(multi.timer);multi.timer=setTimeout(endMpRound,30000);
  }
  function submitMp() {
    if(!multi||multi.state.phase!=='play')return;
    const answer=String($('p57-mp-answer')&&$('p57-mp-answer').value||'').trim();if(!answer)return;
    if(multi.role==='host'){
      const r=submitRoomAnswer(multi.state,multi.playerId,answer);if(r.accepted){sendMp('answer-status',{playerId:multi.playerId,correct:r.correct,players:Object.values(multi.state.players),answered:r.answered});mpBroadcastState();mpRender();if(r.answered>=Object.keys(multi.state.players).length)endMpRound();}
    } else sendMp('answer',{playerId:multi.playerId,answer});
    const i=$('p57-mp-answer');if(i)i.disabled=true;
  }
  function endMpRound() {
    if(!multi||multi.role!=='host'||multi.state.phase!=='play')return;
    clearTimeout(multi.timer);const reveal=finishRoomRound(multi.state);if(!reveal)return;
    multi.lastAnswer=reveal.answer;
    sendMp('round-reveal',{answer:reveal.answer,players:reveal.players,answers:reveal.answers,roundData:{prompt:multi.state.roundData.prompt,answer:reveal.answer}});
    mpRender();
  }
  async function leaveMp() {
    if(!multi)return;clearTimeout(multi.timer);clearTimeout(multi.joinTimer);
    try{if(multi.role==='host')await sendMp('room-ended',{});if(multi.channel)await multi.channel.unsubscribe();if(multi.client&&multi.channel)await multi.client.removeChannel(multi.channel);}catch(_){ }
    multi=null;renderHome();
  }

  function exportDeck(deck) {
    const data={format:'plugga-language-deck',version:1,name:deck.name,language1:deck.language1,language2:deck.language2,words:deck.words.map(w=>({a:w.a,b:w.b,aliases:w.aliases||[]}))};
    const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(deck.name||'spraklista').replace(/[^a-z0-9_-]+/gi,'-')+'.json';a.click();URL.revokeObjectURL(url);
  }
  function exportAll() {
    const data=getCustomDecks().map(d=>({name:d.name,language1:d.language1,language2:d.language2,words:d.words.map(w=>({a:w.a,b:w.b,aliases:w.aliases||[]}))}));
    const blob=new Blob([JSON.stringify({format:'plugga-language-decks',version:1,decks:data},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='plugga-spraklistor.json';a.click();URL.revokeObjectURL(url);
  }

  function showJSONExample() {
    root(`${topBack('JSON-format','Du kan importera en ordlista som JSON.') }<section class="p57-card"><pre style="white-space:pre-wrap;overflow-wrap:anywhere;background:#f7f5ed;padding:12px;border-radius:9px">${esc(JSON.stringify({name:'Tyska',language1:'Svenska',language2:'Tyska',words:[{a:'apa',b:'Affe'},{a:'hund',b:'Hund'},{a:'katt',b:'Katze'}]},null,2))}</pre><p class="p57-muted">TXT-format fungerar också: <code>Language 1#Language 2</code> (rubrik valfri), följt av en rad per ord, exempelvis <code>apa#Affe</code>.</p></section>`);
  }

  function handleAction(button) {
    const action=button.dataset.action,d=activeDeck();
    try {
      if(action==='home')return renderHome();
      if(action==='create')return createView(null);
      if(action==='cancel-edit')return renderHome();
      if(action==='open-deck')return openDeck(button.dataset.id);
      if(action==='save-deck'){
        const parsed=parseText($('p57-words').value),words=parsed.words.map(cleanWord).filter(Boolean);
        if(!words.length)throw new Error('Skriv minst ett ordpar enligt formatet apa#Affe.');
        if(words.length>LIMIT_WORDS)throw new Error(`Högst ${LIMIT_WORDS} ord per språklista.`);
        const existing=button.dataset.id?getCustomDecks().find(x=>x.id===button.dataset.id):null;
        const deck=cleanDeck({id:existing?existing.id:id(),name:$('p57-name').value.trim()||'Min ordlista',language1:$('p57-lang1').value.trim()||'Språk 1',language2:$('p57-lang2').value.trim()||'Språk 2',words,createdAt:existing?existing.createdAt:now(),updatedAt:now()});
        if(!deck)throw new Error('Ordlistan kunde inte sparas. Kontrollera innehållet.');
        updateDeck(deck);activeDeckId=deck.id;return openDeck(deck.id);
      }
      if(action==='import'){return $('p57-file').click();}
      if(action==='json-example'||action==='import-format')return showJSONExample();
      if(action==='export-all')return exportAll();
      if(action==='export-deck')return exportDeck(d);
      if(action==='edit-deck')return createView(d);
      if(action==='delete-deck'){
        const decks=readJSON(DECKS_KEY,[]).map(cleanDeck).filter(Boolean);const item=decks.find(x=>x.id===d.id);if(item){item.deleted=true;item.updatedAt=now();saveCustomDecks(decks); }return renderHome();
      }
      if(action==='add-word')return addWordView();
      if(action==='append-word'){
        const a=$('p57-add-a').value.trim(),b=$('p57-add-b').value.trim();if(!a||!b)throw new Error('Fyll i båda språken.');
        if(d.builtin)throw new Error('Den inbyggda listan kan inte ändras. Skapa en egen lista först.');
        if(d.words.length>=LIMIT_WORDS)throw new Error(`Högst ${LIMIT_WORDS} ord per språklista.`);
        d.words.push({id:id(),a,b,aliases:[]});d.updatedAt=now();updateDeck(d);return openDeck(d.id);
      }
      if(action==='practice')return practice();
      if(action==='practice-check'||action==='practice-skip'){
        const g=currentGame,w=g.words[g.index],correct=action==='practice-skip'?false:[w.b].concat(w.aliases||[]).some(x=>norm(x)===norm($('p57-answer').value));
        if(correct)g.correct++;else g.wrong.push(w);touchProgress(d.id,correct);
        $('p57-answer-result').textContent=correct?'Rätt!':'Rätt svar: '+w.b;
        setTimeout(()=>{g.index++;practiceQuestion();},500);return;
      }
      if(action==='hangman')return startHangman();
      if(action==='memory')return startMemory();
      if(action==='race')return startRace();
      if(action==='hangman-next'){if(currentGame.mistakes<currentGame.max)touchProgress(d.id,true);return startHangman();}
      if(action==='memory-again')return startMemory();
      if(action==='race-again')return startRace();
      if(action==='pronunciation')return pronunciationView();
      if(action==='pronunciation-next')return pronunciationView();
      if(action==='pronounce-listen'){
        const Utterance=window.SpeechSynthesisUtterance;if(!Utterance||!window.speechSynthesis)throw new Error('Uppläsning stöds inte i den här webbläsaren.');
        const utterance=new Utterance(currentGame.word.b);utterance.lang=langTag(d.language2);utterance.rate=.86;window.speechSynthesis.cancel();window.speechSynthesis.speak(utterance);return;
      }
      if(action==='pronounce-record')return beginRecognition();
      if(action==='tutor')return tutorView();
      if(action==='tutor-ask'||action==='tutor-example')return askTutor(action==='tutor-example');
      if(action==='multiplayer')return mpView();
      if(action==='mp-host')return hostRoom();
      if(action==='mp-join')return joinRoom();
      if(action==='mp-start'||action==='mp-next')return startMpRound();
      if(action==='mp-submit')return submitMp();
      if(action==='mp-finish')return endMpRound();
      if(action==='mp-end')return leaveMp();
      if(action==='mp-leave')return leaveMp();
      if(action==='sync'){
        if(typeof window.kontoSynka!=='function'||typeof window.kontoInloggad!=='function'||!window.kontoInloggad()){$('p57-sync-status').textContent='Logga in på ett Plugga-konto först. Dina listor finns kvar lokalt.';return;}
        $('p57-sync-status').textContent='Synkar språklistor och träningsresultat…';window.kontoSynka().then(()=>$('p57-sync-status').textContent='Synk begärd. Kontrollera molnstatusen högst upp på sidan.').catch(e=>$('p57-sync-status').textContent=e.message||'Synken misslyckades.');return;
      }
    } catch(e) { const err=$('p57-edit-error')||$('p57-import-status');if(err)err.textContent=e.message||'Något gick fel.';else alert(e.message||'Något gick fel.'); }
  }

  function beginRecognition() {
    const d=activeDeck(),w=currentGame.word,Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!Recognition){const out=$('p57-pronunciation-result');if(out)out.textContent='Taligenkänning stöds inte i din webbläsare. Du kan fortfarande lyssna på uttalet.';return;}
    try {
      if(recognition){try{recognition.abort();}catch(_){}}
      recognition=new Recognition();recognition.lang=langTag(d.language2);recognition.interimResults=false;recognition.maxAlternatives=1;recognition.continuous=false;
      const out=$('p57-pronunciation-result');out.textContent='Lyssnar… säg ordet tydligt.';
      recognition.onresult=event=>{
        const transcript=event.results&&event.results[0]&&event.results[0][0]?event.results[0][0].transcript:'';
        const score=scorePronunciation(w.b,transcript);out.textContent=`Webbläsaren hörde: “${transcript}”. Textmatchning: ${score.score}/100 ${score.exact?'– exakt textmatchning.':score.score>=80?'– nära.':'– försök igen.'} Detta bedömer transkriptionen, inte ditt uttal ljud för ljud.`;if(score.score>=80)touchProgress(d.id,true);else touchProgress(d.id,false);
      };
      recognition.onerror=event=>{out.textContent=event.error==='not-allowed'?'Mikrofonbehörighet nekades. Tillåt mikrofonen för webbplatsen.':'Taligenkänningen misslyckades ('+event.error+'). Försök igen eller använd Lyssna.';};
      recognition.onend=()=>{if(out&&out.textContent==='Lyssnar… säg ordet tydligt.')out.textContent='Inget tal uppfattades. Tryck igen och kontrollera mikrofonen.';};
      recognition.start();
    } catch(e) { const out=$('p57-pronunciation-result');if(out)out.textContent='Kunde inte starta mikrofonen: '+e.message; }
  }

  document.addEventListener('click',event=>{
    const action=event.target.closest&&event.target.closest('[data-action]');if(action){handleAction(action);return;}
    const letter=event.target.closest&&event.target.closest('[data-letter]');
    if(letter&&currentGame&&currentGame.type==='hangman'&&!currentGame.done){const ch=letter.dataset.letter;if(!currentGame.guessed.includes(ch)){currentGame.guessed.push(ch);if(!Array.from(currentGame.word.b).some(c=>norm(c)===norm(ch)))currentGame.mistakes++;renderHangman();}return;}
    const card=event.target.closest&&event.target.closest('[data-card]');
    if(card&&currentGame&&currentGame.type==='memory'&&!currentGame.lock){const i=+card.dataset.card,g=currentGame;if(g.flipped.includes(i)||g.matched.includes(i))return;g.flipped.push(i);if(g.flipped.length===2){g.moves++;g.lock=true;const [a,b]=g.flipped;if(g.cards[a].pair===g.cards[b].pair){g.matched.push(a,b);g.flipped=[];g.lock=false;renderMemory();}else{renderMemory();setTimeout(()=>{if(currentGame===g){g.flipped=[];g.lock=false;renderMemory();}},850);}}else renderMemory();}
    const lane=event.target.closest&&event.target.closest('[data-lane]');
    if(lane&&currentGame&&currentGame.type==='race'&&currentGame.lives>0){const chosen=currentGame.options[+lane.dataset.lane];if(norm(chosen.b)===norm(currentGame.word.b)){currentGame.score+=Math.round(100*currentGame.speed);currentGame.speed=Math.min(3,currentGame.speed+.15);currentGame.streak++;touchProgress(currentGame.deckId,true);raceQuestion();}else{currentGame.lives--;currentGame.streak=0;currentGame.speed=Math.max(.6,currentGame.speed-.2);touchProgress(currentGame.deckId,false);if(currentGame.lives<=0){currentGame.done=true;renderRace('Spelet är slut.');}else raceQuestion();}return;}
  });

  $('modSprak').addEventListener('change',async event=>{
    if(event.target.id==='p57-file'&&event.target.files&&event.target.files[0]){
      const file=event.target.files[0];try{const raw=await file.text();const parsed=parseImport(raw);if(parsed.decks){parsed.decks.forEach(item=>updateDeck(cleanDeck({id:id(),name:item.name,language1:item.language1,language2:item.language2,words:item.words,createdAt:now(),updatedAt:now()})));renderHome();}else{const deck=cleanDeck({id:id(),name:parsed.name&&parsed.name!=='Importerad ordlista'?parsed.name:file.name.replace(/\.(txt|json)$/i,''),language1:parsed.language1,language2:parsed.language2,words:parsed.words,createdAt:now(),updatedAt:now()});if(!deck)throw new Error('Inga giltiga ord hittades.');updateDeck(deck);activeDeckId=deck.id;openDeck(deck.id);}}
      catch(e){const status=$('p57-import-status');if(status)status.textContent=e.message||'Importen misslyckades.';else alert(e.message||'Importen misslyckades.');}event.target.value='';
    }
  });

  window.sprakMeny = renderHome;
  if (localStorage.getItem('flod-mode')==='sprak') renderHome();
})();

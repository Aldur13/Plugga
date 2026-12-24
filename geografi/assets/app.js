(() => {
  'use strict';

  const DATA = window.GEO_DATA;
  const $ = (id) => document.getElementById(id);
  const MODE_NAMES = {countries:'Länder',capitals:'Huvudstäder',cities:'Städer',regions:'Regioner'};
  const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const MAX_GEO_PLAYERS = 30;
  const WORLD_TOPO_URL = 'vendor/countries-50m.json';
  const glog = (m) => { try { window.glog && window.glog(m); } catch (_) {} };
  const state = {
    selectedMode:'countries', selectedScope:'world', map:null, countryLayer:null, countryFeatures:[],
    solo:null, soloTimer:null, multiRole:null, peer:null, hostState:null, remoteState:null,
    roomCode:null, hostConnections:new Map(), guestConnection:null, multiTimer:null,
    lastTargets:[], guessMarker:null, targetMarker:null, distanceLine:null,
    multiGuessLocked:false, tileLayer:null
  };

  const normalise = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]/g,'');
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  // Geography room messages come from another browser session. Allow only the plain emphasis span.
  function safeQuestionMarkup(value) {
    return escapeHtml(String(value || ''))
      .replace(/&lt;span&gt;/gi, '<span>')
      .replace(/&lt;\/span&gt;/gi, '</span>');
  }
  const showToast = (message) => {
    const node = $('toast'); node.textContent = message; node.classList.add('show');
    clearTimeout(showToast.timeout); showToast.timeout = setTimeout(() => node.classList.remove('show'), 2600);
  };
  const setConnectionLabel = (label, online=true) => {
    $('connection-label').textContent = label;
    document.querySelector('.online-dot').style.background = online ? '#2dbb9e' : '#e5a84f';
  };
  const openView = (view) => {
    document.querySelectorAll('.view').forEach(el => el.classList.toggle('active', el.id === `view-${view}`));
    document.querySelectorAll('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.view === view));
    if (view === 'play' && state.multiRole) $('view-play').classList.add('is-running');
    if (view !== 'play') $('view-play').classList.remove('is-running');
    if (state.map) setTimeout(() => state.map.invalidateSize(), 100);
  };

  function initMap() {
    if (!window.L) {
      setConnectionLabel('Kartbibliotek saknas',false);
      showToast('Kartbiblioteket kunde inte laddas. Kontrollera internetanslutningen.');
      return;
    }
    state.map = L.map('map',{worldCopyJump:true,minZoom:2,zoomControl:true,preferCanvas:true}).setView([20,5],2);
    // Ingen OpenStreetMap-bakgrund: den skriver ut städer och huvudstäder, alltså facit.
    state.map.on('click', event => handleMapGuess(event.latlng,null));
    $('reset-map').addEventListener('click', resetMapView);
    loadCountryShapes();
  }

  async function loadCountryShapes() {
    try {
      if (!window.topojson) throw new Error('TopoJSON-biblioteket saknas');
      const response = await fetch(WORLD_TOPO_URL, {cache:'force-cache'});
      if (!response.ok) throw new Error(`Kartdata svarade ${response.status}`);
      const topology = await response.json();
      const geojson = topojson.feature(topology,topology.objects.countries);
      state.countryFeatures = geojson.features;
      state.countryLayer = L.geoJSON(geojson,{
        style: () => ({color:'#879bb8',weight:.65,opacity:.8,fillColor:'#f4f1e8',fillOpacity:1}),
        onEachFeature: (feature,layer) => {
          layer.on('mouseover', () => layer.setStyle({fillColor:'#8ea6ff',fillOpacity:.55,weight:1.1}));
          layer.on('mouseout', () => state.countryLayer.resetStyle(layer));
          layer.on('click', event => {
            if (event.originalEvent) L.DomEvent.stopPropagation(event.originalEvent);
            handleMapGuess(event.latlng,feature.properties?.name || '');
          });
        }
      }).addTo(state.map);
      setConnectionLabel('Kartan är redo');
    } catch (error) {
      console.warn('Kunde inte ladda landsgränser:',error);
      setConnectionLabel('Kartgränser offline',false);
      showToast('Kartan kunde inte hämtas. Ladda om sidan.');
    }
  }

  function resetMapView() {
    if (!state.map) return;
    const cfg = DATA.scopes[state.selectedScope] || DATA.scopes.world;
    state.map.setView(cfg.center,cfg.zoom,{animate:true});
  }

  function setMode(mode) {
    state.selectedMode = mode;
    document.querySelectorAll('.mode-option').forEach(button => button.classList.toggle('selected',button.dataset.mode===mode));
    $('question-title').innerHTML = `Var ligger <span>${mode === 'countries' ? 'landet' : MODE_NAMES[mode].toLowerCase()}</span>?`;
    if (state.solo?.phase === 'play') showToast('Spelläget ändras nästa gång du startar ett quiz.');
  }

  function setScope(scope, mapSelect=true) {
    state.selectedScope = scope;
    if (mapSelect) $('map-scope').value = scope;
    $('scope-label').textContent = DATA.scopes[scope]?.label || 'Hela världen';
    resetMapView();
  }

  function getPool(mode, scope) {
    if (mode === 'countries') {
      if (scope === 'Sweden') return [];
      return DATA.countries.filter(item => scope === 'world' || item.scope === scope);
    }
    if (mode === 'capitals') {
      return DATA.countries.filter(item => scope === 'world' ? true : scope === 'Sweden' ? item.sv === 'Sverige' : item.scope === scope)
        .map(item => ({id:`cap-${item.id}`,name:item.capital,country:item.sv,scope:item.scope,lat:item.lat,lon:item.lon}));
    }
    if (mode === 'cities') {
      return DATA.cities.filter(item => scope === 'world' ? true : scope === 'Sweden' ? item.country === 'Sverige' : item.scope === scope);
    }
    return DATA.regions.filter(item => scope === 'world' ? true : scope === 'Sweden' ? item.country === 'Sverige' : item.scope === scope);
  }

  function makePrompt(target,mode) {
    if (mode === 'countries') return {title:`Hitta landet: <span>${escapeHtml(target.sv)}</span>`,sub:'Klicka på landet på kartan.'};
    if (mode === 'capitals') return {title:`Hitta huvudstaden <span>i ${escapeHtml(target.sv || target.country)}</span>`,sub:'Markera var huvudstaden ligger.'};
    if (mode === 'cities') return {title:`Hitta staden: <span>${escapeHtml(target.name)}</span>`,sub:`Staden ligger i ${escapeHtml(target.country)}. Klicka på kartan.`};
    return {title:`Hitta regionen: <span>${escapeHtml(target.name)}</span>`,sub:`Region i ${escapeHtml(target.country)}. Markera ungefär mitt i området.`};
  }

  function chooseTarget(mode,scope) {
    const pool = getPool(mode,scope);
    if (!pool.length) return null;
    let candidates = pool.filter(item => !state.lastTargets.includes(item.id));
    if (!candidates.length) { state.lastTargets = []; candidates = pool; }
    const target = candidates[Math.floor(Math.random()*candidates.length)];
    state.lastTargets.push(target.id);
    if (state.lastTargets.length > 10) state.lastTargets.shift();
    return target;
  }

  function haversine(lat1,lon1,lat2,lon2) {
    const rad = value => value * Math.PI / 180;
    const dLat = rad(lat2-lat1), dLon = rad(lon2-lon1);
    const a = Math.sin(dLat/2)**2 + Math.cos(rad(lat1))*Math.cos(rad(lat2))*Math.sin(dLon/2)**2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
  }
  function scoreDistance(distance) { return Math.max(1,Math.min(1000,Math.round(1000*Math.exp(-distance/700)))); }
  function formatDistance(km) { return km < 1 ? `${Math.round(km*1000)} meter` : `${Math.round(km).toLocaleString('sv-SE')} km`; }
  function isCorrectCountry(target,featureName) {
    if (!featureName || !target) return false;
    const aliases = {
      'United States of America':['unitedstates','unitedstatesofamerica','usa'],
      'The Bahamas':['bahamas','thebahamas'],
      'Türkiye':['turkiye','turkey'],
      'Democratic Republic of the Congo':['democraticrepublicofthecongo','drcongo','congodemocraticrepublic'],
      'Ivory Coast':['ivorycoast','cotedivoire'],
      'Czechia':['czechia','czechrepublic']
    };
    const targetNames = [target.name,...(aliases[target.name]||[])].map(normalise);
    return targetNames.includes(normalise(featureName));
  }

  function clearMarkers() {
    [state.guessMarker,state.targetMarker,state.distanceLine].forEach(layer => { if (layer && state.map?.hasLayer(layer)) state.map.removeLayer(layer); });
    state.guessMarker = state.targetMarker = state.distanceLine = null;
  }
  function addGuessMarker(lat,lon) {
    if (state.guessMarker) state.map.removeLayer(state.guessMarker);
    state.guessMarker = L.marker([lat,lon],{icon:L.divIcon({className:'custom-pin',html:'<span class="guess-pin"></span>',iconSize:[18,18],iconAnchor:[9,9]})}).addTo(state.map);
  }
  function addTargetMarker(lat,lon,label) {
    if (state.targetMarker) state.map.removeLayer(state.targetMarker);
    state.targetMarker = L.marker([lat,lon],{icon:L.divIcon({className:'custom-pin',html:'<span class="target-pin"></span>',iconSize:[18,18],iconAnchor:[9,9]})}).addTo(state.map);
    if (label) state.targetMarker.bindTooltip(escapeHtml(label),{direction:'top',offset:[0,-10]}).openTooltip();
    if (state.guessMarker) {
      const guess = state.guessMarker.getLatLng();
      state.distanceLine = L.polyline([[guess.lat,guess.lng],[lat,lon]],{color:'#4569f5',weight:2,dashArray:'6 7',opacity:.8}).addTo(state.map);
    }
  }
  function updateTimer(value,urgent=false) {
    $('timer-value').textContent = String(Math.max(0,value));
    $('timer-ring').classList.toggle('urgent',urgent);
  }
  function setQuestion(target,mode) {
    const prompt = makePrompt(target,mode);
    $('question-title').innerHTML = prompt.title;
    $('question-subtitle').textContent = prompt.sub;
  }

  function startSolo() {
    if (state.multiRole) { showToast('Du är redan i en multiplayer-match.'); return; }
    const mode = state.selectedMode;
    const scope = state.selectedScope;
    const pool = getPool(mode,scope);
    if (!pool.length) {
      showToast(mode === 'countries' && scope === 'Sweden' ? 'Välj Hela världen eller en världsdel för att träna länder.' : 'Det finns inga frågor för det här kartvalet ännu.');
      return;
    }
    const count = Number($('round-count').value);
    const seconds = Number($('round-time').value);
    state.solo = {phase:'play',mode,scope,total:count,time:seconds,index:0,totalScore:0,roundScores:[],target:null,deadline:0,answered:false};
    $('view-play').classList.add('is-running');
    setTimeout(() => { if (state.map) state.map.invalidateSize(); }, 120);
    $('solo-summary').classList.add('hidden');
    $('feedback-card').classList.add('hidden');
    $('map-instruction').textContent = 'Klicka på kartan för att placera din gissning';
    beginSoloRound();
  }

  function beginSoloRound() {
    const game = state.solo;
    if (!game) return;
    if (game.index >= game.total) { finishSoloGame(); return; }
    game.target = chooseTarget(game.mode,game.scope);
    if (!game.target) { showToast('Det finns inga frågor för den valda kartan.'); game.phase='done'; return; }
    game.phase = 'play'; game.answered = false; game.deadline = Date.now()+game.time*1000;
    clearMarkers(); $('feedback-card').classList.add('hidden');
    $('solo-summary').classList.add('hidden');
    $('round-label').textContent = `RUNDA ${game.index+1} AV ${game.total}`;
    document.querySelector('.live-tag').innerHTML = '<i></i> SOLO';
    setQuestion(game.target,game.mode);
    $('map-instruction').textContent = 'Placera din markör på kartan';
    updateTimer(game.time,false);
    clearInterval(state.soloTimer);
    state.soloTimer = setInterval(() => {
      const remaining = Math.max(0,Math.ceil((game.deadline-Date.now())/1000));
      updateTimer(remaining,remaining<=5);
      if (remaining<=0 && !game.answered) finishSoloRound(null,null);
    },200);
  }

  function handleMapGuess(latlng,featureName) {
    if (!state.map) return;
    if (state.multiRole) {
      handleMultiMapGuess(latlng,featureName);
      return;
    }
    const game = state.solo;
    if (!game || game.phase !== 'play' || game.answered) {
      if (!game || game.phase !== 'play') showToast('Starta ett quiz innan du markerar kartan.');
      return;
    }
    finishSoloRound(latlng,featureName);
  }

  function finishSoloRound(latlng,featureName) {
    const game = state.solo;
    if (!game || game.phase !== 'play' || game.answered) return;
    game.answered = true; game.phase='result'; clearInterval(state.soloTimer);
    let score = 0, distance = null;
    if (latlng) {
      addGuessMarker(latlng.lat,latlng.lng);
      distance = haversine(latlng.lat,latlng.lng,game.target.lat,game.target.lon);
      score = game.mode==='countries' && isCorrectCountry(game.target,featureName) ? 1000 : scoreDistance(distance);
    }
    game.totalScore += score;
    game.roundScores.push({score,distance,target:game.target});
    addTargetMarker(game.target.lat,game.target.lon,game.mode==='countries'?game.target.sv:game.target.name);
    $('map-instruction').textContent = latlng ? `Din gissning: ${formatDistance(distance)} från rätt plats` : 'Tiden tog slut — här var rätt plats';
    $('feedback-card').classList.remove('hidden');
    $('feedback-score').textContent = score.toLocaleString('sv-SE');
    if (!latlng) {
      $('feedback-title').textContent = 'Tiden är ute';
      $('feedback-detail').textContent = `Rätt svar: ${game.mode==='countries'?game.target.sv:game.target.name}`;
      $('feedback-icon').textContent = '◷';
    } else {
      $('feedback-title').textContent = score>=850?'Imponerande träff!':score>=500?'Bra gissning!':score>=150?'Du är på rätt spår':'Bra försök — fortsätt träna!';
      $('feedback-detail').textContent = game.mode==='countries' && isCorrectCountry(game.target,featureName) ? `${game.target.sv} är rätt land.` : `${formatDistance(distance)} från ${game.mode==='countries'?game.target.sv:game.target.name}.`;
      $('feedback-icon').textContent = score>=700?'✦':'◎';
    }
    $('next-question').textContent = game.index+1>=game.total?'Visa resultat →':'Nästa fråga →';
    $('next-question').onclick = () => { game.index++; beginSoloRound(); };
    updateTimer(0,false);
    saveStats(score);
  }

  function finishSoloGame() {
    const game = state.solo; if (!game) return;
    game.phase='done'; clearInterval(state.soloTimer);
    const average = Math.round(game.totalScore / Math.max(1,game.total));
    $('question-title').innerHTML = 'Quizet är <span>klart!</span>';
    $('question-subtitle').textContent = 'Här är din sammanställning.';
    $('round-label').textContent = 'RESULTAT';
    updateTimer(0,false); $('feedback-card').classList.add('hidden');
    const rows = game.roundScores.map((item,index)=>`<div class="result-line"><span>Runda ${index+1}</span><b>${item.score.toLocaleString('sv-SE')} p</b></div>`).join('');
    $('solo-summary').innerHTML = `<h3>Starkt jobbat!</h3><div class="summary-score">${game.totalScore.toLocaleString('sv-SE')} poäng</div><p>Genomsnitt: ${average.toLocaleString('sv-SE')} poäng per runda · ${MODE_NAMES[game.mode]} · ${DATA.scopes[game.scope].label}</p><div class="summary-rounds">${rows}</div><div class="summary-actions"><button id="restart-solo">Spela igen</button><button id="change-solo">Ändra inställningar</button></div>`;
    $('solo-summary').classList.remove('hidden');
    $('restart-solo').onclick = () => { state.lastTargets=[]; startSolo(); };
    $('change-solo').onclick = () => { state.solo=null; $('view-play').classList.remove('is-running'); document.body.classList.remove('multiplayer-active'); $('solo-summary').classList.add('hidden'); $('feedback-card').classList.add('hidden'); $('map-instruction').textContent='Starta ett quiz för att visa kartan.'; };
  }

  function saveStats(score) {
    try {
      const saved = JSON.parse(localStorage.getItem('pluggageostats')||'{}');
      saved.played = (saved.played||0)+1; saved.best = Math.max(saved.best||0,score||0);
      localStorage.setItem('pluggageostats',JSON.stringify(saved)); renderStats();
    } catch (_) { /* local storage can be disabled */ }
  }
  function renderStats() {
    try { const saved=JSON.parse(localStorage.getItem('pluggageostats')||'{}'); $('stat-best').textContent=(saved.best||0).toLocaleString('sv-SE'); $('stat-played').textContent=(saved.played||0).toLocaleString('sv-SE'); } catch (_) {}
  }

  // -------------------------- Multiplayer --------------------------
  function makeRoomCode() { let code=''; for(let i=0;i<6;i++) code+=CHARS[Math.floor(Math.random()*CHARS.length)]; return code; }
  function setMultiStatus(message,kind='info') {
    const node=$('multi-status'); node.classList.remove('hidden'); node.textContent=message;
    node.style.borderLeft = `3px solid ${kind==='error'?'#e46e6e':kind==='ok'?'#27b69a':'#7893f7'}`;
  }
  function clearMultiSession() {
    clearInterval(state.multiTimer);
    if (state.peer) { try { state.peer.destroy(); } catch (_) {} }
    state.peer=null; state.guestConnection=null; state.hostConnections.clear(); state.multiRole=null; state.hostState=null; state.remoteState=null; state.roomCode=null; state.multiGuessLocked=false;
    document.body.classList.remove('multiplayer-active'); $('multi-game-banner').classList.add('hidden');
    clearMarkers();
  }
  function loadRealtimeTransport() {
    return window.supabase && window.RumPeer ? Promise.resolve() : Promise.reject(new Error('Supabase laddades inte'));
  }
  function setMultiBanner(html) {
    const node=$('multi-game-banner'); node.innerHTML=html; node.classList.remove('hidden');
  }
  function addMultiPlayerToHost(peerId,name) {
    if (!state.hostState || state.hostState.phase!=='lobby' || state.hostState.players.length >= MAX_GEO_PLAYERS) return false;
    if (state.hostState.players.some(player=>normalise(player.name)===normalise(name))) return false;
    state.hostState.players.push({id:peerId,name:String(name||'Spelare').slice(0,18),score:0,connected:true,hasGuessed:false,lastPoints:0,lastDistance:null,guess:null});
    return true;
  }
  function wireHostConnection(connection) {
    connection.on('open',()=>{glog('VÄRD: datakanal öppen med '+connection.peer);});
    connection.on('iceStateChanged',x=>glog('VÄRD: ICE-status = '+x));
    connection.on('data',message=>{glog('VÄRD: fick '+(message&&message.type));handleHostMessage(connection.peer,message);});
    connection.on('close',()=>{
      glog('VÄRD: datakanal stängd ('+connection.peer+')');
      state.hostConnections.delete(connection.peer);
      if(state.hostState){const player=state.hostState.players.find(item=>item.id===connection.peer);if(player){player.connected=false;broadcastHostState();renderHostMulti();}}
    });
    connection.on('error',error=>console.warn('Peeranslutning:',error));
  }
  function hostCreateRoom() {
    if (!window.supabase || !window.RumPeer) { setMultiStatus('Multiplayerbiblioteket är inte laddat. Kontrollera nätanslutningen.','error'); return; }
    clearMultiSession();
    const button=$('create-room'); button.disabled=true; button.textContent='Skapar rum…';
    const name=($('host-name').value.trim()||'Värd').slice(0,18);
    const code=makeRoomCode(); state.roomCode=code; state.multiRole='host';
    const peerId=`pluggageo${code.toLowerCase()}`;
    try { glog('VÄRD: skapar rum '+code); state.peer=new RumPeer(peerId); }
    catch(error){button.disabled=false;button.innerHTML='Skapa rum <span>→</span>';setMultiStatus(error.message,'error');return;}
    state.peer.on('open',(pid)=>{
      glog('VÄRD: Supabase Realtime ansluten, id = '+pid);
      state.hostState={phase:'lobby',code,mode:$('multi-mode').value,scope:$('multi-scope').value,rounds:Number($('multi-rounds').value),time:Number($('multi-time').value),round:0,deadline:0,question:'Väntar på spelare',players:[{id:'HOST',name,score:0,connected:true,hasGuessed:false,lastPoints:0,lastDistance:null,guess:null}],reveal:null};
      button.disabled=false;button.innerHTML='Skapa rum <span>→</span>';
      setMultiStatus('Rummet är öppet. Dela spelkoden med dina vänner.','ok');
      document.body.classList.add('multiplayer-active'); openView('play'); $('view-play').classList.add('is-running'); setScope(state.hostState.scope,false);
      $('feedback-card').classList.add('hidden'); $('solo-summary').classList.add('hidden');
      $('question-title').innerHTML='Väntar på <span>spelare…</span>';$('question-subtitle').textContent='Dela koden så kan andra gå med.';$('round-label').textContent='LOBBY';updateTimer(0,false);
      $('map-instruction').textContent='Matchen börjar när värden startar den';
      renderHostMulti();
    });
    state.peer.on('connection',connection=>{glog('VÄRD: inkommande anslutning från '+connection.peer);state.hostConnections.set(connection.peer,connection);wireHostConnection(connection);});
    state.peer.on('connection-state',connectionState=>{
      glog('VÄRD: Realtime-status '+connectionState.status+(connectionState.message?' – '+connectionState.message:''));
      if(connectionState.status==='reconnecting')setMultiStatus('Tillfälligt avbrott. Försöker återansluta till spelrummet…','info');
    });
    state.peer.on('reconnected',()=>{
      glog('VÄRD: Realtime återansluten');
      if(state.multiRole==='host')broadcastHostState();
    });
    state.peer.on('error',error=>{
      console.error('Geografi Realtime host error',error);glog('VÄRD: Realtime-FEL '+error.type+' – '+(error.message||''));
      clearMultiSession();
      button.disabled=false;button.innerHTML='Skapa rum <span>→</span>';
      setMultiStatus(realtimeErrorText(error),'error');
    });
  }

  function realtimeErrorText(error) {
    const detail=String(error?.message||'').trim();
    if(error?.type==='network') return 'Supabase Realtime kunde inte slutföra anslutningen eller skicka ett meddelande.'+(detail?' '+detail:'');
    return `Multiplayerfel: ${detail||error?.type||'okänt fel'}`;
  }

  async function guestJoinRoom() {
    const code=$('join-code').value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);
    const name=($('join-name').value.trim()||'Spelare').slice(0,18);
    if(code.length!==6){setMultiStatus('Spelkoden ska innehålla sex tecken.','error');return;}
    clearMultiSession(); const button=$('join-room'); button.disabled=true;button.textContent='Ansluter…';
    try { await loadRealtimeTransport(); }
    catch(error){button.disabled=false;button.innerHTML='Gå med i rum <span>→</span>';setMultiStatus('Kunde inte ladda multiplayerbiblioteket. Kontrollera internetanslutningen.','error');return;}
    glog('GÄST: går med i rum '+code+' som "'+name+'"'); state.multiRole='guest';state.roomCode=code;state.peer=new RumPeer();
    state.peer.on('connection-state',connectionState=>{
      glog('GÄST: Realtime-status '+connectionState.status+(connectionState.message?' – '+connectionState.message:''));
      if(connectionState.status==='reconnecting')setMultiStatus('Tillfälligt avbrott. Försöker återansluta till värden…','info');
    });
    state.peer.on('reconnected',()=>glog('GÄST: Realtime återansluten'));
    state.peer.on('open',(pid)=>{
      glog('GÄST: Realtime-klient redo, id = '+pid+'. Ansluter till värden…');
      const conn=state.peer.connect(`pluggageo${code.toLowerCase()}`,{reliable:true,serialization:'json'});
      state.guestConnection=conn;
      conn.on('iceStateChanged',x=>glog('GÄST: ICE-status = '+x));
      conn.on('open',()=>{glog('GÄST: Realtime-kanal öppen – skickar join');conn.send({type:'join',name});button.disabled=false;button.innerHTML='Gå med i rum <span>→</span>';setMultiStatus('Ansluten. Väntar på värdens matchstart…','ok');document.body.classList.add('multiplayer-active');openView('play');$('view-play').classList.add('is-running');});
      conn.on('reconnected',()=>{glog('GÄST: återansluten – synkar spelaren med värden');conn.send({type:'join',name});});
      conn.on('data',message=>{glog('GÄST: fick '+(message&&message.type));handleGuestMessage(message);});
      conn.on('close',()=>{glog('GÄST: datakanal stängd');setMultiStatus('Anslutningen till värden stängdes.','error');});
      conn.on('error',error=>{glog('GÄST: anslutningsfel '+(error&&(error.type||error.message)));clearMultiSession();button.disabled=false;button.innerHTML='Gå med i rum <span>→</span>';setMultiStatus(realtimeErrorText(error),'error');});
      setTimeout(()=>{if(!conn.open){clearMultiSession();button.disabled=false;button.innerHTML='Gå med i rum <span>→</span>';setMultiStatus('Hittade ingen värd med den koden. Kontrollera koden och att värdens flik fortfarande är öppen.','error');}},9000);
    });
    state.peer.on('error',error=>{clearMultiSession();button.disabled=false;button.innerHTML='Gå med i rum <span>→</span>';setMultiStatus(realtimeErrorText(error),'error');});
  }

  function handleHostMessage(peerId,message) {
    if(!message || !state.hostState) return;
    if(message.type==='join') {
      const existingPlayer=state.hostState.players.find(item=>item.id===peerId);
      if(existingPlayer){
        existingPlayer.connected=true;
        const {target,...publicState}=state.hostState;
        state.hostConnections.get(peerId)?.send({type:'state',state:publicState});
        broadcastHostState();renderHostMulti();return;
      }
      if(state.hostState.phase!=='lobby'){const conn=state.hostConnections.get(peerId);conn?.send({type:'reject',reason:'Matchen har redan börjat.'});return;}
      const name=String(message.name||'Spelare').trim().slice(0,18)||'Spelare';
      if(state.hostState.players.length>=MAX_GEO_PLAYERS){state.hostConnections.get(peerId)?.send({type:'reject',reason:'Rummet är fullt (max 30 personer inklusive värden).'});return;}
      if(!addMultiPlayerToHost(peerId,name)) {state.hostConnections.get(peerId)?.send({type:'reject',reason:'Namnet används redan i rummet. Ändra spelarnamn och försök igen.'});return;}
      broadcastHostState();renderHostMulti();return;
    }
    if(message.type==='guess') {
      const player=state.hostState.players.find(item=>item.id===peerId);
      if(!player || state.hostState.phase!=='play' || Date.now()>state.hostState.deadline || player.hasGuessed || Number(message.round)!==state.hostState.round) return;
      applyHostGuess(player,message.lat,message.lon,message.countryName||'');
    }
  }

  function applyHostGuess(player,lat,lon,countryName) {
    const target=state.hostState?.target;
    if(!target || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat)>90 || Math.abs(lon)>180) return;
    const distance=haversine(lat,lon,target.lat,target.lon);
    const points=state.hostState.mode==='countries' && isCorrectCountry(target,countryName)?1000:scoreDistance(distance);
    player.hasGuessed=true;player.lastPoints=points;player.lastDistance=distance;player.guess={lat,lon,countryName};player.score+=points;
    broadcastHostState();renderHostMulti();
  }

  function broadcastHostState() {
    if(state.multiRole!=='host'||!state.hostState) return;
    const {target,...publicState}=state.hostState;
    const packet={type:'state',state:publicState};
    state.hostConnections.forEach(conn=>{if(conn.open){try{conn.send(packet);}catch(error){console.warn(error);}}});
  }
  function broadcastReveal() {
    if(state.multiRole!=='host'||!state.hostState) return;
    const payload={type:'reveal',state:{...state.hostState,reveal:state.hostState.reveal}};
    state.hostConnections.forEach(conn=>{if(conn.open){try{conn.send(payload);}catch(error){console.warn(error);}}});
  }
  function handleGuestMessage(message) {
    if(!message) return;
    if(message.type==='reject'){showToast(message.reason||'Du kunde inte gå med.');clearMultiSession();openView('multiplayer');return;}
    if(message.type==='state'){
      const previousRound=state.remoteState?.round;
      state.remoteState=message.state;
      if (state.remoteState.scope && state.selectedScope !== state.remoteState.scope) setScope(state.remoteState.scope,false);
      if(previousRound!==state.remoteState.round){state.multiGuessLocked=false;clearMarkers();}
      renderGuestMulti();
    }
    if(message.type==='reveal'){
      state.remoteState=message.state;state.multiGuessLocked=true;renderGuestMulti();
      clearMarkers();
      if(state.remoteState.reveal?.guessByPlayer){
        const mine=state.remoteState.reveal.guessByPlayer.find(item=>item.name===getMyGuestName());
        if(mine?.guess)addGuessMarker(mine.guess.lat,mine.guess.lon);
      }
      if(state.remoteState.reveal?.target)addTargetMarker(state.remoteState.reveal.target.lat,state.remoteState.reveal.target.lon,state.remoteState.reveal.target.label);
    }
  }

  function getMyGuestName(){return ($('join-name').value.trim()||'Spelare').slice(0,18);}
  function startHostMatch() {
    const g=state.hostState;if(!g||g.phase!=='lobby')return;
    if(g.players.length<2){showToast('Bjud in minst en spelare innan matchen startar.');return;}
    state.lastTargets=[];startHostRound();
  }
  function startHostRound() {
    const g=state.hostState;if(!g)return;
    if(g.round>=g.rounds){g.phase='finished';g.reveal=null;g.question='Matchen är klar';broadcastHostState();renderHostMulti();return;}
    const target=chooseTarget(g.mode,g.scope);
    if(!target){showToast('Det finns inga frågor för den valda kartan.');return;}
    g.round+=1;g.phase='play';g.target=target;g.deadline=Date.now()+g.time*1000;g.question=makePrompt(target,g.mode).title;g.reveal=null;
    g.players.forEach(p=>{p.hasGuessed=false;p.lastPoints=0;p.lastDistance=null;p.guess=null;});
    clearMarkers();updateTimer(g.time,false);$('round-label').textContent=`RUNDA ${g.round} AV ${g.rounds}`;document.querySelector('.live-tag').innerHTML='<i></i> MULTI';
    $('question-title').innerHTML=safeQuestionMarkup(g.question);$('question-subtitle').textContent='Klicka på kartan innan tiden tar slut.';$('map-instruction').textContent='Din gissning skickas till värden och låses.';
    broadcastHostState();renderHostMulti();
    clearInterval(state.multiTimer);
    state.multiTimer=setInterval(()=>{
      const remaining=Math.max(0,Math.ceil((g.deadline-Date.now())/1000));updateTimer(remaining,remaining<=5);
      if(remaining<=0&&g.phase==='play')endHostRound();
    },200);
  }
  function endHostRound() {
    const g=state.hostState;if(!g||g.phase!=='play')return;
    clearInterval(state.multiTimer);g.phase='reveal';g.reveal={target:{lat:g.target.lat,lon:g.target.lon,label:g.mode==='countries'?g.target.sv:g.target.name},guessByPlayer:g.players.map(p=>({name:p.name,score:p.lastPoints||0,distance:p.lastDistance,guess:p.guess}))};
    addTargetMarker(g.target.lat,g.target.lon,g.reveal.target.label);
    $('question-subtitle').textContent=`Rätt plats: ${g.reveal.target.label}`;$('map-instruction').textContent='Rundan är avslutad. Se poängen och fortsätt när alla är redo.';updateTimer(0,false);
    broadcastReveal();renderHostMulti();
  }
  function handleMultiMapGuess(latlng,featureName) {
    if(state.multiRole==='host'){
      const g=state.hostState;if(!g||g.phase!=='play')return;
      const host=g.players.find(p=>p.id==='HOST');if(!host||host.hasGuessed)return;
      addGuessMarker(latlng.lat,latlng.lng);applyHostGuess(host,latlng.lat,latlng.lng,featureName||'');
      $('map-instruction').textContent='Din gissning är låst. Vänta på de andra spelarna.';
      return;
    }
    if(state.multiRole==='guest'){
      const g=state.remoteState;if(!g||g.phase!=='play'||state.multiGuessLocked)return;
      state.multiGuessLocked=true;addGuessMarker(latlng.lat,latlng.lng);
      state.guestConnection?.send({type:'guess',round:g.round,lat:latlng.lat,lon:latlng.lng,countryName:featureName||''});
      $('map-instruction').textContent='Gissningen är skickad och låst. Vänta på rundans resultat.';
      renderGuestMulti();
    }
  }

  function buildScoreboard(players,showRound=false) {
    const sorted=[...(players||[])].sort((a,b)=>(b.score||0)-(a.score||0));
    return `<table class="scoreboard"><thead><tr><th>Spelare</th><th>Status</th><th>Poäng</th></tr></thead><tbody>${sorted.map((p,i)=>`<tr><td>${i===0&&p.score>0?'★ ':''}${escapeHtml(p.name)}</td><td>${showRound?(p.lastPoints?`+${p.lastPoints}`:'—'):(p.connected===false?'Frånkopplad':p.hasGuessed?'Klar':'Väntar')}</td><td>${(p.score||0).toLocaleString('sv-SE')}</td></tr>`).join('')}</tbody></table>`;
  }
  function renderHostMulti() {
    const g=state.hostState;if(!g)return;
    const players=g.players||[];const count=players.length;
    let body='';let action='';
    if(g.phase==='lobby'){
      body=`<p class="muted">${count} spelare i rummet. Dela koden med de andra.</p>${buildScoreboard(players)}`;
      action=`<button id="host-action">Starta match</button><button id="copy-room" class="secondary">Kopiera kod</button>`;
    } else if(g.phase==='play'){
      body=`<div class="lobby-question"><strong>Runda ${g.round} av ${g.rounds}</strong><small>${players.filter(p=>p.hasGuessed).length} av ${count} har svarat · ${MODE_NAMES[g.mode]}</small></div>${buildScoreboard(players)}`;
      action=`<button id="host-action" class="secondary">Avsluta rundan nu</button><button id="copy-room" class="secondary">Kopiera kod</button>`;
    } else if(g.phase==='reveal'){
      body=`<div class="lobby-question"><strong>${escapeHtml(g.reveal?.target?.label||'Rätt svar')}</strong><small>Rundans poäng visas i tabellen.</small></div>${buildScoreboard(players,true)}`;
      action=`<button id="host-action">${g.round>=g.rounds?'Visa slutresultat':'Nästa fråga'}</button><button id="copy-room" class="secondary">Kopiera kod</button>`;
    } else {
      body=`<div class="lobby-question"><strong>Matchen är avslutad!</strong><small>Slutresultat · ${g.round} rundor</small></div>${buildScoreboard(players,true)}`;
      action=`<button id="copy-room" class="secondary">Kopiera kod</button><button id="leave-multi" class="secondary">Lämna match</button>`;
    }
    setMultiBanner(`<div class="multi-banner-head"><div><span class="live-tag"><i></i> MULTIPLAYER</span><strong>Rum ${escapeHtml(g.code)}</strong></div><div class="multi-banner-code">${escapeHtml(g.code)}</div></div>${body}<div class="lobby-controls">${action}</div>`);
    $('host-action')?.addEventListener('click',()=>{
      if(g.phase==='lobby')startHostMatch();else if(g.phase==='play')endHostRound();else if(g.phase==='reveal')startHostRound();
    });
    $('copy-room')?.addEventListener('click',copyRoomCode);
    $('leave-multi')?.addEventListener('click',()=>{clearMultiSession();openView('multiplayer');});
  }
  function renderGuestMulti() {
    const g=state.remoteState;if(!g)return;
    const roundChanged=Number($('round-label').dataset.round||0)!==g.round;
    $('round-label').dataset.round=String(g.round||0);
    $('round-label').textContent=g.phase==='lobby'?'LOBBY':g.phase==='finished'?'SLUTRESULTAT':`RUNDA ${g.round} AV ${g.rounds}`;
    document.querySelector('.live-tag').innerHTML='<i></i> MULTI';
    if(g.phase==='play'){
      $('question-title').innerHTML=safeQuestionMarkup(g.question);$('question-subtitle').textContent=state.multiGuessLocked?'Du har svarat. Vänta på de andra.':'Klicka på kartan innan tiden tar slut.';
      $('map-instruction').textContent=state.multiGuessLocked?'Din gissning är låst':'Placera din markör på kartan';
      $('timer-ring').classList.toggle('urgent',((g.deadline-Date.now())/1000)<=5);
    } else if(g.phase==='reveal'){
      $('question-title').innerHTML='Rätt svar: <span>'+escapeHtml(g.reveal?.target?.label||'')+'</span>';$('question-subtitle').textContent='Rundan är avslutad. Vänta på att värden startar nästa.';
      $('map-instruction').textContent='Se var rätt plats låg.';updateTimer(0,false);
      if(g.reveal?.target)addTargetMarker(g.reveal.target.lat,g.reveal.target.lon,g.reveal.target.label);
    } else if(g.phase==='finished'){
      $('question-title').innerHTML='Matchen är <span>klar!</span>';$('question-subtitle').textContent='Slutresultat visas nedanför.';updateTimer(0,false);
    } else {
      $('question-title').innerHTML='Väntar på <span>värden…</span>';$('question-subtitle').textContent='Värden startar matchen när alla är redo.';updateTimer(0,false);
    }
    const players=g.players||[];
    const revealRows=g.reveal?.guessByPlayer||[];
    const body=g.phase==='reveal'||g.phase==='finished'?buildScoreboard(players,true):buildScoreboard(players);
    setMultiBanner(`<div class="multi-banner-head"><div><span class="live-tag"><i></i> MULTIPLAYER</span><strong>Rum ${escapeHtml(g.code||state.roomCode)}</strong></div><div class="multi-banner-code">${escapeHtml(g.code||state.roomCode||'')}</div></div><p class="muted">${g.phase==='lobby'?'Du är ansluten. Matchen startar snart.':g.phase==='play'?(state.multiGuessLocked?'Du har låst din gissning.':'Din tur – markera en plats på kartan.'):'Väntar på värden.'}</p>${body}<div class="lobby-controls"><button id="guest-leave" class="secondary">Lämna match</button></div><div class="fine-print">Värden styr matchens rundor. Din poäng räknas av värdens webbläsare.</div>`);
    $('guest-leave')?.addEventListener('click',()=>{clearMultiSession();openView('multiplayer');});
    if(roundChanged&&g.phase==='play')clearMarkers();
  }
  function copyRoomCode() {
    const code=state.roomCode||state.hostState?.code||state.remoteState?.code;
    if(!code)return;
    if(navigator.clipboard?.writeText){navigator.clipboard.writeText(code).then(()=>showToast('Spelkoden kopierades.')).catch(()=>showToast(`Spelkod: ${code}`));}
    else showToast(`Spelkod: ${code}`);
  }

  function updateMultiTimer() {
    let deadline=null;
    if(state.multiRole==='host'&&state.hostState?.phase==='play')deadline=state.hostState.deadline;
    else if(state.multiRole==='guest'&&state.remoteState?.phase==='play')deadline=state.remoteState.deadline;
    if(deadline){const remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000));updateTimer(remaining,remaining<=5);}
  }

  // -------------------------- UI wiring --------------------------
  document.querySelectorAll('.nav-item').forEach(button=>button.addEventListener('click',()=>openView(button.dataset.view)));
  document.querySelectorAll('.mode-option').forEach(button=>button.addEventListener('click',()=>setMode(button.dataset.mode)));
  $('map-scope').addEventListener('change',event=>setScope(event.target.value));
  $('start-solo').addEventListener('click',startSolo);
  $('create-room').addEventListener('click',async()=>{try{await loadRealtimeTransport();hostCreateRoom();}catch(error){setMultiStatus('Kunde inte ladda multiplayerbiblioteket. Kontrollera internetanslutningen.','error');}});
  $('join-room').addEventListener('click',guestJoinRoom);
  $('join-code').addEventListener('input',event=>{event.target.value=event.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6);});
  $('multi-scope').addEventListener('change',()=>{});
  $('round-label').dataset.round='0';

  renderStats(); initMap();
  setScope('world');
  setInterval(updateMultiTimer,200);

  window.addEventListener('beforeunload',event=>{
    if(state.multiRole==='host'&&state.hostState&&['lobby','play','reveal'].includes(state.hostState.phase)){
      event.preventDefault();event.returnValue='Värdens flik behöver vara öppen medan matchen pågår.';
    }
  });


  // -------------------------- Geography modes v5.8 --------------------------
  const baseBeginSoloRound58 = beginSoloRound;
  const baseFinishSoloRound58 = finishSoloRound;
  const baseFinishSoloGame58 = finishSoloGame;
  const baseStartHostMatch58 = startHostMatch;
  const baseStartHostRound58 = startHostRound;
  const baseEndHostRound58 = endHostRound;
  const baseApplyHostGuess58 = applyHostGuess;
  const baseAddPlayer58 = addMultiPlayerToHost;
  const baseHostMessage58 = handleHostMessage;
  const baseMapGuess58 = handleMultiMapGuess;
  const baseBuildScoreboard58 = buildScoreboard;
  const baseRenderHost58 = renderHostMulti;
  const baseRenderGuest58 = renderGuestMulti;
  const baseMultiTimer58 = updateMultiTimer;
  const SOLO_MODES58 = {standard:'Standard',survival:'Survival',endless:'Endless',timed:'Timed'};
  const modeName58 = mode => SOLO_MODES58[mode] || 'Standard';
  const activePlayers58 = g => (g?.players||[]).filter(p=>!p.eliminated);
  function endHostMatch58(){
    const g=state.hostState;if(!g||g.phase==='finished')return;
    clearInterval(state.multiTimer);clearTimeout(state.v58NextTimer);
    g.phase='finished';g.question='Matchen är klar';g.finishedAfterReveal=true;
    broadcastHostState();renderHostMulti();
  }
  function configureSolo58(game){
    if(!game||game._v58ModeReady)return;
    game.modeType=$('solo-game-mode')?.value||'standard';
    game.lives=3;
    game.overallDuration=game.modeType==='timed'?Number($('solo-total-time')?.value||120):0;
    game.overallDeadline=game.modeType==='timed'?Date.now()+game.overallDuration*1000:0;
    game.autoNextTimer=null;
    game._v58ModeReady=true;
    if(['survival','endless','timed'].includes(game.modeType))game.total=Infinity;
  }
  beginSoloRound=function(){
    const game=state.solo;
    if(!game)return baseBeginSoloRound58();
    configureSolo58(game);
    if(game.modeType==='timed'&&Date.now()>=game.overallDeadline){finishSoloGame();return;}
    baseBeginSoloRound58();
    if(!state.solo||game.phase!=='play')return;
    if(game.modeType==='timed')game.deadline=Math.min(game.deadline,game.overallDeadline);
    $('next-question').disabled=false;
    if(game.modeType==='survival')$('round-label').textContent=`SURVIVAL · ♥ ${game.lives} liv kvar`;
    else if(game.modeType==='endless')$('round-label').textContent=`ENDLESS · RUNDA ${game.index+1}`;
    else if(game.modeType==='timed')$('round-label').textContent=`TIMED · ${Math.max(0,Math.ceil((game.overallDeadline-Date.now())/1000))} sek kvar`;
    clearInterval(state.soloTimer);
    state.soloTimer=setInterval(()=>{
      const now=Date.now();
      const limit=game.modeType==='timed'?Math.min(game.deadline,game.overallDeadline):game.deadline;
      const remaining=Math.max(0,Math.ceil((limit-now)/1000));
      updateTimer(remaining,remaining<=5);
      if(game.modeType==='timed'&&now>=game.overallDeadline&&!game.answered){finishSoloRound(null,null);return;}
      if(now>=game.deadline&&!game.answered)finishSoloRound(null,null);
    },200);
  };
  finishSoloRound=function(latlng,featureName){
    const game=state.solo;if(!game)return baseFinishSoloRound58(latlng,featureName);
    clearTimeout(game.autoNextTimer);
    baseFinishSoloRound58(latlng,featureName);
    const result=game.roundScores[game.roundScores.length-1];
    const score=result?result.score:0;
    const next=$('next-question'),stop=$('end-solo');
    if(stop){stop.classList.toggle('hidden',game.modeType!=='endless');stop.onclick=()=>finishSoloGame();}
    if(game.modeType==='survival'){
      if(score<300)game.lives=Math.max(0,game.lives-1);
      $('feedback-detail').textContent += game.lives>0?` · ♥ ${game.lives} liv kvar`:' · Inga liv kvar';
      next.textContent=game.lives<=0?'Visa resultat →':'Nästa fråga →';
      next.onclick=()=>{if(game.lives<=0){finishSoloGame();return;}game.index++;beginSoloRound();};
    } else if(game.modeType==='endless'){
      next.textContent='Nästa fråga →';next.onclick=()=>{game.index++;beginSoloRound();};
    } else if(game.modeType==='timed'){
      next.textContent='Nästa fråga automatiskt…';next.disabled=true;
      game.autoNextTimer=setTimeout(()=>{
        next.disabled=false;
        if(!state.solo||game.phase!=='result')return;
        if(Date.now()>=game.overallDeadline){finishSoloGame();return;}
        game.index++;beginSoloRound();
      },900);
    }
  };
  finishSoloGame=function(){
    const game=state.solo;if(!game)return;
    clearTimeout(game.autoNextTimer);
    const previousTotal=game.total;
    if(!Number.isFinite(game.total))game.total=Math.max(1,game.roundScores.length);
    baseFinishSoloGame58();
    game.total=previousTotal;
    if(game.modeType&&game.modeType!=='standard'){
      const p=$('solo-summary')?.querySelector('p');
      if(p)p.textContent=`${modeName58(game.modeType)} · ${game.roundScores.length} frågor · ${MODE_NAMES[game.mode]} · ${DATA.scopes[game.scope].label}`;
    }
  };

  // Multiplayer mode selection is read when the host presses Start, not when the room is created.
  addMultiPlayerToHost=function(peerId,name){
    const added=baseAddPlayer58(peerId,name);
    if(added&&state.hostState){const p=state.hostState.players.find(x=>x.id===peerId);if(p){p.lives=3;p.eliminated=false;}}
    return added;
  };
  startHostMatch=function(){
    const g=state.hostState;if(!g)return;
    g.modeType=$('multi-game-mode')?.value||'standard';
    g.totalTime=g.modeType==='timed'?Number($('multi-total-time')?.value||120):0;
    g.totalDeadline=g.modeType==='timed'?Date.now()+g.totalTime*1000:0;
    g.finishedAfterReveal=false;
    g.players.forEach(p=>{p.lives=3;p.eliminated=false;p.hasGuessed=false;});
    if(g.modeType!=='standard')g.rounds=Number.MAX_SAFE_INTEGER;
    baseStartHostMatch58();
  };
  startHostRound=function(){
    const g=state.hostState;if(!g)return baseStartHostRound58();
    if(g.modeType==='timed'&&g.totalDeadline&&Date.now()>=g.totalDeadline){endHostMatch58();return;}
    if(g.modeType==='survival'&&g.round>0&&activePlayers58(g).length<=1){endHostMatch58();return;}
    if(g.modeType!=='standard')g.rounds=Number.MAX_SAFE_INTEGER;
    clearTimeout(state.v58NextTimer);
    baseStartHostRound58();
    if(g.phase==='play'){
      if(g.modeType==='timed'&&g.totalDeadline)g.deadline=Math.min(g.deadline,g.totalDeadline);
      g.players.forEach(p=>{if(p.eliminated)p.hasGuessed=true;});
      if(g.modeType==='survival')$('round-label').textContent=`SURVIVAL · ${activePlayers58(g).length} kvar`;
      else if(g.modeType==='endless')$('round-label').textContent=`ENDLESS · RUNDA ${g.round}`;
      else if(g.modeType==='timed')$('round-label').textContent=`TIMED · ${Math.max(0,Math.ceil((g.totalDeadline-Date.now())/1000))} sek kvar`;
      broadcastHostState();renderHostMulti();
    }
  };
  endHostRound=function(){
    const g=state.hostState;if(!g||g.phase!=='play')return baseEndHostRound58();
    if(g.modeType==='survival'){
      g.players.forEach(p=>{
        if(!p.eliminated&&!p.hasGuessed){p.lives=Math.max(0,(Number.isFinite(p.lives)?p.lives:3)-1);p.eliminated=p.lives<=0;p.hasGuessed=true;p.lastPoints=0;p.lastDistance=null;}
      });
    }
    baseEndHostRound58();
    if(g.modeType==='timed'){
      g.finishedAfterReveal=Date.now()>=g.totalDeadline;
      if(!g.finishedAfterReveal){clearTimeout(state.v58NextTimer);state.v58NextTimer=setTimeout(()=>{if(state.hostState===g&&g.phase==='reveal'){if(Date.now()>=g.totalDeadline)endHostMatch58();else startHostRound();}},1100);}
    }
    if(g.modeType==='survival'&&activePlayers58(g).length<=1)g.finishedAfterReveal=true;
    if(g.finishedAfterReveal){clearTimeout(state.v58NextTimer);broadcastHostState();renderHostMulti();}
  };
  applyHostGuess=function(player,lat,lon,countryName){
    const g=state.hostState;if(!player)return;if(g?.modeType==='survival'&&(player.eliminated||player.hasGuessed))return;
    baseApplyHostGuess58(player,lat,lon,countryName);
    if(g?.modeType==='survival'&&player&&player.lastPoints<300){player.lives=Math.max(0,(Number.isFinite(player.lives)?player.lives:3)-1);player.eliminated=player.lives<=0;}
    if(g){broadcastHostState();renderHostMulti();if(g.modeType==='survival'&&activePlayers58(g).every(p=>p.hasGuessed)&&activePlayers58(g).length>0)endHostRound();}
  };
  handleHostMessage=function(peerId,message){
    if(message?.type==='guess'&&state.hostState?.modeType==='survival'){
      const player=state.hostState.players.find(p=>p.id===peerId);if(!player||player.eliminated)return;
    }
    return baseHostMessage58(peerId,message);
  };
  handleMultiMapGuess=function(latlng,featureName){
    if(state.multiRole==='host'&&state.hostState?.modeType==='survival'){
      const player=state.hostState.players.find(p=>p.id==='HOST');if(!player||player.eliminated)return showToast('Du är utslagen och kan inte gissa mer.');
    }
    if(state.multiRole==='guest'&&state.remoteState?.modeType==='survival'){
      const mine=(state.remoteState.players||[]).find(p=>normalise(p.name)===normalise(getMyGuestName()));
      if(mine?.eliminated)return showToast('Du är utslagen och kan inte gissa mer.');
    }
    return baseMapGuess58(latlng,featureName);
  };
  buildScoreboard=function(players,showRound=false){
    const sorted=[...(players||[])].sort((a,b)=>(b.score||0)-(a.score||0));
    return `<table class="scoreboard"><thead><tr><th>Spelare</th><th>Status</th><th>Poäng</th></tr></thead><tbody>${sorted.map((p,i)=>{const status=p.eliminated?'Utslagen':p.connected===false?'Frånkopplad':showRound?(p.lastPoints?`+${p.lastPoints}`:'—'):p.hasGuessed?'Klar':'Väntar';const modeType=state.multiRole==='host'?state.hostState?.modeType:state.remoteState?.modeType;const lives=modeType==='survival'?(p.eliminated?'':Number.isFinite(p.lives)?` · ♥ ${p.lives}`:''):'';return `<tr><td>${i===0&&p.score>0?'★ ':''}${escapeHtml(p.name)}</td><td>${status}${lives}</td><td>${(p.score||0).toLocaleString('sv-SE')}</td></tr>`;}).join('')}</tbody></table>`;
  };
  renderHostMulti=function(){
    baseRenderHost58();
    const g=state.hostState;if(!g)return;
    const banner=$('multi-game-banner');if(!banner)return;
    const question=banner.querySelector('.lobby-question');
    if(question&&g.modeType&&g.modeType!=='standard'){
      const heading=question.querySelector('strong'),small=question.querySelector('small');
      if(heading&&g.phase==='play')heading.textContent=modeName58(g.modeType)+(g.modeType==='survival'?` · ${activePlayers58(g).length} kvar`:` · runda ${g.round}`);
      if(small)small.textContent=g.modeType==='timed'?`Tidstävling · ${Math.max(0,Math.ceil((g.totalDeadline-Date.now())/1000))} sek kvar`:g.modeType==='survival'?'Fel gissning ger ett förlorat liv.':'Fortsätt tills värden avslutar matchen.';
    }
    const action=banner.querySelector('.lobby-controls');
    if(g.phase==='reveal'){
      const btn=$('host-action');
      if(btn&&g.finishedAfterReveal){const clone=btn.cloneNode(true);clone.textContent='Visa slutresultat';btn.replaceWith(clone);clone.addEventListener('click',endHostMatch58);}
      else if(btn&&g.modeType==='timed')btn.textContent='Nästa fråga';
      else if(btn&&g.modeType==='endless')btn.textContent='Nästa fråga';
      if(action&&(g.modeType==='endless'||g.modeType==='survival')&&!$('v58-host-stop')){const stop=document.createElement('button');stop.id='v58-host-stop';stop.className='secondary';stop.textContent='Avsluta match';stop.addEventListener('click',endHostMatch58);action.appendChild(stop);}
    }
    if(g.phase==='play'&&g.modeType==='timed'&&question){const small=question.querySelector('small');if(small)small.textContent=`${activePlayers58(g).length} spelare kvar · ${Math.max(0,Math.ceil((g.totalDeadline-Date.now())/1000))} sek återstår totalt`;}
  };
  renderGuestMulti=function(){
    baseRenderGuest58();
    const g=state.remoteState;if(!g)return;
    if(g.modeType&&g.modeType!=='standard'){
      $('round-label').textContent=g.modeType==='survival'?`SURVIVAL · ${activePlayers58(g).length} kvar`:g.modeType==='endless'?`ENDLESS · RUNDA ${g.round}`:`TIMED · ${Math.max(0,Math.ceil(((g.totalDeadline||Date.now())-Date.now())/1000))} sek kvar`;
      const banner=$('multi-game-banner');const small=banner?.querySelector('.muted');if(small)small.textContent=modeName58(g.modeType)+' · '+(g.modeType==='survival'?'Fel gissning kostar ett liv.':g.modeType==='endless'?'Värden avslutar matchen.':'Samla poäng innan tiden tar slut.');
    }
  };
  updateMultiTimer=function(){
    baseMultiTimer58();
    const g=state.multiRole==='host'?state.hostState:state.remoteState;
    if(!g||g.modeType!=='timed'||!g.totalDeadline)return;
    const totalLeft=Math.max(0,Math.ceil((g.totalDeadline-Date.now())/1000));
    const roundLeft=g.phase==='play'?Math.max(0,Math.ceil((g.deadline-Date.now())/1000)):totalLeft;
    updateTimer(Math.min(totalLeft,roundLeft),Math.min(totalLeft,roundLeft)<=5);
    if(state.multiRole==='host'&&totalLeft<=0){
      if(g.phase==='play')endHostRound();
      else if(g.phase==='reveal'&&!g.finishedAfterReveal){g.finishedAfterReveal=true;clearTimeout(state.v58NextTimer);broadcastHostState();renderHostMulti();}
    }
  };

  // Show the total-match timer only for timed mode and keep the extra controls optional.
  $('solo-game-mode')?.addEventListener('change',()=> $('solo-total-time-wrap')?.classList.toggle('hidden',$('solo-game-mode').value!=='timed'));
  $('multi-game-mode')?.addEventListener('change',()=> $('multi-total-time-wrap')?.classList.toggle('hidden',$('multi-game-mode').value!=='timed'));
  $('end-solo')?.addEventListener('click',()=>finishSoloGame());

})();

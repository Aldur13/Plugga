/* Plugga Språk v5.6 — personal vocabulary decks, imports and mini-games. */
(function (root) {
  'use strict';

  // Unicode-aware matching: imported Greek, Cyrillic, Arabic, CJK, etc. must not
  // collapse to an empty string (which would incorrectly make unrelated answers match).
  const normalise = (value) => String(value == null ? '' : value)
    .normalize('NFD').replace(/\p{M}/gu, '')
    .toLowerCase().replace(/[’`´]/g, "'").replace(/[^\p{L}\p{N}']/gu, ' ').replace(/\s+/g, ' ').trim();
  const isLetter = (value) => /\p{L}/u.test(String(value == null ? '' : value));
  const letterKey = (value) => normalise(value).replace(/\s/g, '');
  function keyboardForAnswer(answer) {
    let alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖÜß';
    if (/\p{Script=Cyrillic}/u.test(answer)) alphabet = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';
    else if (/\p{Script=Greek}/u.test(answer)) alphabet = 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ';
    else if (/\p{Script=Arabic}/u.test(answer)) alphabet = 'ابتثجحخدذرزسشصضطظعغفقكلمنهويءأإآةى';
    else if (/\p{Script=Hebrew}/u.test(answer)) alphabet = 'אבגדהוזחטיכלמנסעפצקרשת';
    else if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(answer)) {
      alphabet = Array.from(new Set(Array.from(answer).filter(isLetter))).join('');
    }
    const existing = new Set(Array.from(alphabet).map(letterKey));
    const extras = Array.from(new Set(Array.from(answer).filter(isLetter)
      .map((letter) => letter.toLocaleUpperCase())
      .filter((letter) => !existing.has(letterKey(letter)))));
    return Array.from(new Set([...Array.from(alphabet), ...extras]));
  }
  const splitAlternatives = (value) => String(value == null ? '' : value)
    .split(';').map((part) => part.trim()).filter(Boolean);
  const cleanWord = (value) => String(value == null ? '' : value).trim().replace(/\s+/g, ' ').slice(0, 160);

  function rowFromValue(value) {
    if (typeof value === 'string') {
      const splitAt = value.indexOf('#');
      if (splitAt < 1) return null;
      const a = cleanWord(value.slice(0, splitAt));
      const b = cleanWord(value.slice(splitAt + 1));
      return a && b ? { a, b } : null;
    }
    if (Array.isArray(value) && value.length >= 2) {
      const a = cleanWord(value[0]);
      const b = cleanWord(value[1]);
      return a && b ? { a, b } : null;
    }
    if (!value || typeof value !== 'object') return null;
    const pick = (keys) => {
      for (const key of keys) {
        if (typeof value[key] === 'string' || typeof value[key] === 'number') return cleanWord(value[key]);
      }
      return '';
    };
    const a = pick(['language1', 'lang1', 'a', 'front', 'source', 'question', 'word', 'from']);
    const b = pick(['language2', 'lang2', 'b', 'back', 'target', 'translation', 'answer', 'to']);
    return a && b ? { a, b } : null;
  }

  function dedupeWords(rows) {
    const seen = new Set();
    const result = [];
    for (const candidate of rows) {
      const row = rowFromValue(candidate);
      if (!row) continue;
      const key = `${normalise(row.a)}\u0000${normalise(row.b)}`;
      if (!key.trim() || seen.has(key)) continue;
      seen.add(key);
      result.push(row);
      if (result.length >= 500) break;
    }
    return result;
  }

  function parseImport(source, fallbackName) {
    const text = String(source == null ? '' : source).replace(/^\uFEFF/, '').trim();
    if (!text) throw new Error('Filen är tom.');
    let parsed = null;
    try { parsed = JSON.parse(text); } catch (_) { /* also accept one pair per line */ }

    let cards = [];
    let name = cleanWord(fallbackName || 'Importerad ordlista') || 'Importerad ordlista';
    let language1 = 'Språk 1';
    let language2 = 'Språk 2';

    if (parsed !== null) {
      if (Array.isArray(parsed)) {
        cards = parsed;
      } else if (parsed && typeof parsed === 'object') {
        name = cleanWord(parsed.name || parsed.title || name) || name;
        language1 = cleanWord(parsed.language1 || parsed.lang1 || language1) || language1;
        language2 = cleanWord(parsed.language2 || parsed.lang2 || language2) || language2;
        const list = [parsed.cards, parsed.words, parsed.pairs].find(Array.isArray);
        if (list) cards = list;
        else cards = Object.entries(parsed).map(([a, b]) => ({ a, b }));
      }
    } else {
      cards = text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('//'));
    }

    const words = dedupeWords(cards).filter((row) =>
      !(normalise(row.a) === 'language 1' && normalise(row.b) === 'language 2'));
    if (!words.length) {
      throw new Error('Hittade inga giltiga ordpar. Använd till exempel apa#affe eller JSON med cards.');
    }
    return { name, language1, language2, words };
  }

  const Core = { normalise, splitAlternatives, rowFromValue, dedupeWords, parseImport };
  root.PluggaLanguageCore = Core;
  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  if (!root.document) return;

  const doc = root.document;
  const host = doc.getElementById('modSprak');
  if (!host) return;
  const escapeHtml = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);
  const randomId = () => `sprak-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const shuffle = (items) => {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const bridge = root.__pluggaLanguageCore || {};
  let builtInWords = [];
  try {
    if (typeof bridge.getBuiltInWords === 'function') {
      builtInWords = bridge.getBuiltInWords().map((item) => ({
        a: Array.isArray(item.sv) ? item.sv.join('; ') : item.a,
        b: Array.isArray(item.de) ? item.de.join('; ') : item.b
      })).filter((item) => item.a && item.b);
    }
  } catch (error) { console.warn('Kunde inte läsa den inbyggda ordlistan:', error); }

  let profile = '';
  try { profile = typeof bridge.getProfile === 'function' ? String(bridge.getProfile() || '') : ''; } catch (_) {}
  const STORAGE_KEY = `plugga-sprak-v56${profile ? ':' + profile : ''}`;
  const BUILTIN_DECK = {
    id: 'builtin-german', name: 'Tyska – från boken', language1: 'Svenska', language2: 'Tyska',
    words: builtInWords, builtin: true
  };
  let saved = readSaved();
  let selectedDeckId = saved.selectedDeckId || BUILTIN_DECK.id;
  let currentView = 'home';
  let quiz = null;
  let hangman = null;
  let memory = null;
  let racer = null;
  let memoryTimeout = null;
  let racerFrame = null;
  let toastTimer = null;

  function readSaved() {
    try {
      const value = JSON.parse(root.localStorage.getItem(STORAGE_KEY) || '{}');
      return {
        selectedDeckId: value.selectedDeckId || BUILTIN_DECK.id,
        decks: Array.isArray(value.decks) ? value.decks.filter((deck) => deck && typeof deck.id === 'string' && Array.isArray(deck.words)) : []
      };
    } catch (_) { return { selectedDeckId: BUILTIN_DECK.id, decks: [] }; }
  }
  function save() {
    saved.selectedDeckId = selectedDeckId;
    try { root.localStorage.setItem(STORAGE_KEY, JSON.stringify(saved)); }
    catch (_) { notify('Kunde inte spara. Webbläsarens lagringsutrymme kan vara fullt.'); }
    try { if (typeof root.molnPush === 'function') root.molnPush(); } catch (_) {}
  }
  function decks() { return [BUILTIN_DECK, ...saved.decks]; }
  function activeDeck() { return decks().find((deck) => deck.id === selectedDeckId) || BUILTIN_DECK; }
  function setDeck(id) {
    selectedDeckId = decks().some((deck) => deck.id === id) ? id : BUILTIN_DECK.id;
    save();
  }
  function notify(message) {
    let node = doc.getElementById('sprakToast');
    if (!node) {
      node = doc.createElement('div'); node.id = 'sprakToast'; node.className = 'sprak-toast';
      node.setAttribute('role', 'status'); node.setAttribute('aria-live', 'polite');
      doc.body.appendChild(node);
    }
    node.textContent = message; node.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => node.classList.remove('show'), 2600);
  }
  function stopGames() {
    if (memoryTimeout) clearTimeout(memoryTimeout);
    memoryTimeout = null;
    if (racerFrame != null && typeof root.cancelAnimationFrame === 'function') root.cancelAnimationFrame(racerFrame);
    racerFrame = null; racer = null; hangman = null; memory = null;
  }
  function backButton() { return '<button class="sprak-button sprak-button-muted" type="button" data-action="home">← Språkmeny</button>'; }
  function deckSelectMarkup() {
    return `<label class="sprak-field"><span>Aktiv ordlista</span><select id="sprakDeckSelect">${decks().map((deck) =>
      `<option value="${escapeHtml(deck.id)}"${deck.id === selectedDeckId ? ' selected' : ''}>${escapeHtml(deck.name)} · ${deck.words.length} ord</option>`).join('')}</select></label>`;
  }
  function renderHome() {
    stopGames(); currentView = 'home';
    const total = decks().reduce((sum, deck) => sum + deck.words.length, 0);
    host.innerHTML = `<div class="sprak-wrap">
      <header class="sprak-hero"><div><p class="sprak-eyebrow">SPRÅKTRÄNING</p><h2>Ord blir kunskap.</h2><p>Bygg egna ordlistor, importera glosor och träna på flera sätt.</p></div><div class="sprak-hero-mark" aria-hidden="true">Aa</div></header>
      <section class="sprak-panel"><div class="sprak-panel-heading"><div><h3>Välj ordlista</h3><p>${decks().length} ordlistor · ${total} ord och fraser</p></div><span class="sprak-counter">${activeDeck().words.length} ord</span></div>
      ${deckSelectMarkup()}
      <div class="sprak-action-grid">
        <button class="sprak-action" type="button" data-action="practice"><span class="sprak-action-icon">✎</span><strong>Öva glosor</strong><small>Översätt och få direkt rättning</small></button>
        <button class="sprak-action" type="button" data-action="games"><span class="sprak-action-icon">◈</span><strong>Spela spel</strong><small>Ordspel, memory och bilrace</small></button>
        <button class="sprak-action" type="button" data-action="manage"><span class="sprak-action-icon">＋</span><strong>Skapa / importera</strong><small>Lägg till egna ord eller JSON</small></button>
      </div></section>
      <section class="sprak-panel"><div class="sprak-panel-heading"><div><h3>Dina ordlistor</h3><p>Ordlistorna sparas automatiskt i den här webbläsaren.</p></div></div>
      <div class="sprak-deck-list">${decks().map((deck) => `<button type="button" class="sprak-deck-row${deck.id === selectedDeckId ? ' is-selected' : ''}" data-deck="${escapeHtml(deck.id)}"><span class="sprak-deck-mark">${deck.builtin ? 'DE' : '＋'}</span><span class="sprak-deck-copy"><strong>${escapeHtml(deck.name)}</strong><small>${escapeHtml(deck.language1)} → ${escapeHtml(deck.language2)} · ${deck.words.length} ord</small></span><span class="sprak-deck-arrow">›</span></button>`).join('')}</div></section>
    </div>`;
    doc.getElementById('sprakDeckSelect').addEventListener('change', (event) => { setDeck(event.target.value); renderHome(); });
    host.querySelectorAll('[data-action]').forEach((button) => button.addEventListener('click', () => route(button.dataset.action)));
    host.querySelectorAll('[data-deck]').forEach((button) => button.addEventListener('click', () => { setDeck(button.dataset.deck); renderHome(); }));
  }
  function route(view) {
    if (view === 'home') return renderHome();
    if (view === 'practice') return renderPracticeSetup();
    if (view === 'games') return renderGames();
    if (view === 'manage') return renderManage();
  }
  function renderPracticeSetup() {
    currentView = 'practice'; stopGames();
    const deck = activeDeck();
    host.innerHTML = `<div class="sprak-wrap"><div class="sprak-topline">${backButton()}<span class="sprak-step">ÖVA GLOSOR</span></div>
      <section class="sprak-panel"><h2>Träna på ${escapeHtml(deck.name)}</h2><p class="sprak-help">Du får ett ord i taget. Skriv översättningen och se direkt om den stämmer.</p>
      <div class="sprak-config-grid"><label class="sprak-field"><span>Riktning</span><select id="sprakDirection"><option value="a-b">${escapeHtml(deck.language1)} → ${escapeHtml(deck.language2)}</option><option value="b-a">${escapeHtml(deck.language2)} → ${escapeHtml(deck.language1)}</option></select></label>
      <label class="sprak-field"><span>Antal frågor</span><select id="sprakCount"><option value="10">10</option><option value="20">20</option><option value="all">Alla (${deck.words.length})</option></select></label></div>
      <button class="sprak-button sprak-button-primary" id="sprakStartPractice" ${deck.words.length ? '' : 'disabled'}>Starta övning →</button>${deck.words.length ? '' : '<p class="sprak-empty">Den här ordlistan är tom. Lägg till ord först.</p>'}</section></div>`;
    host.querySelector('[data-action="home"]').addEventListener('click', renderHome);
    const start = doc.getElementById('sprakStartPractice');
    if (start) start.addEventListener('click', () => {
      const count = doc.getElementById('sprakCount').value;
      const items = shuffle(deck.words).slice(0, count === 'all' ? deck.words.length : Number(count));
      quiz = { items, direction: doc.getElementById('sprakDirection').value, index: 0, correct: 0, wrong: [] };
      renderQuizCard();
    });
  }
  function quizSides(item) {
    return quiz.direction === 'a-b'
      ? { prompt: item.a, answers: splitAlternatives(item.b), from: activeDeck().language1, to: activeDeck().language2 }
      : { prompt: item.b, answers: splitAlternatives(item.a), from: activeDeck().language2, to: activeDeck().language1 };
  }
  function renderQuizCard(result) {
    currentView = 'quiz';
    if (!quiz || quiz.index >= quiz.items.length) return renderQuizResult();
    const item = quiz.items[quiz.index];
    const sides = quizSides(item);
    host.innerHTML = `<div class="sprak-wrap"><div class="sprak-topline">${backButton()}<span class="sprak-step">FRÅGA ${quiz.index + 1} / ${quiz.items.length}</span></div>
      <section class="sprak-panel"><div class="sprak-progress"><span style="width:${Math.round(quiz.index / quiz.items.length * 100)}%"></span></div><p class="sprak-language-label">${escapeHtml(sides.from)} → ${escapeHtml(sides.to)}</p><h2 class="sprak-big-word">${escapeHtml(sides.prompt)}</h2>
      <label class="sprak-field"><span>Ditt svar</span><input id="sprakAnswer" type="text" autocomplete="off" autocapitalize="off" placeholder="Skriv översättningen här"></label><p id="sprakAnswerFeedback" class="sprak-feedback" aria-live="polite"></p>
      <div class="sprak-button-row"><button class="sprak-button sprak-button-muted" id="sprakShowAnswer" type="button">Visa svaret</button><button class="sprak-button sprak-button-primary" id="sprakCheckAnswer" type="button">Kolla svar</button></div></section></div>`;
    host.querySelector('[data-action="home"]').addEventListener('click', renderHome);
    const answer = doc.getElementById('sprakAnswer');
    const check = () => {
      if (quiz.answered) { quiz.index++; delete quiz.answered; return renderQuizCard(); }
      const value = answer.value.trim(); if (!value) return;
      const isCorrect = sides.answers.some((candidate) => normalise(candidate) === normalise(value));
      quiz.answered = true;
      if (isCorrect) quiz.correct++; else quiz.wrong.push({ prompt: sides.prompt, expected: sides.answers[0], given: value });
      answer.disabled = true;
      const feedback = doc.getElementById('sprakAnswerFeedback');
      feedback.className = `sprak-feedback ${isCorrect ? 'is-correct' : 'is-wrong'}`;
      feedback.textContent = isCorrect ? 'Rätt svar!' : `Rätt svar: ${sides.answers.join(' / ')}`;
      const button = doc.getElementById('sprakCheckAnswer'); button.textContent = quiz.index + 1 === quiz.items.length ? 'Visa resultat' : 'Nästa ord';
      doc.getElementById('sprakShowAnswer').hidden = true;
    };
    doc.getElementById('sprakCheckAnswer').addEventListener('click', check);
    doc.getElementById('sprakShowAnswer').addEventListener('click', () => {
      if (quiz.answered) return;
      quiz.answered = true; quiz.wrong.push({ prompt: sides.prompt, expected: sides.answers[0], given: '—' });
      answer.disabled = true;
      const feedback = doc.getElementById('sprakAnswerFeedback');
      feedback.className = 'sprak-feedback is-wrong'; feedback.textContent = `Svar: ${sides.answers.join(' / ')}`;
      doc.getElementById('sprakShowAnswer').hidden = true;
      doc.getElementById('sprakCheckAnswer').textContent = quiz.index + 1 === quiz.items.length ? 'Visa resultat' : 'Nästa ord';
    });
    answer.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); check(); } });
    answer.focus();
  }
  function renderQuizResult() {
    currentView = 'quiz-result';
    host.innerHTML = `<div class="sprak-wrap"><section class="sprak-panel sprak-result-panel"><div class="sprak-result-icon">✓</div><h2>Övningen är klar!</h2><p class="sprak-result-score">${quiz.correct} / ${quiz.items.length} rätt</p><p>${quiz.wrong.length ? `${quiz.wrong.length} ord att träna mer på.` : 'Snyggt! Alla svar satt.'}</p>
      ${quiz.wrong.length ? `<div class="sprak-review-list">${quiz.wrong.map((item) => `<div><span>${escapeHtml(item.prompt)}</span><strong>${escapeHtml(item.expected)}</strong></div>`).join('')}</div>` : ''}
      <div class="sprak-button-row"><button class="sprak-button sprak-button-muted" id="sprakReturnHome">Språkmeny</button><button class="sprak-button sprak-button-primary" id="sprakRepeat">Öva igen</button></div></section></div>`;
    doc.getElementById('sprakReturnHome').addEventListener('click', renderHome);
    doc.getElementById('sprakRepeat').addEventListener('click', renderPracticeSetup);
  }
  function renderGames() {
    currentView = 'games'; stopGames();
    const deck = activeDeck();
    host.innerHTML = `<div class="sprak-wrap"><div class="sprak-topline">${backButton()}<span class="sprak-step">MINISPEL</span></div>
      <header class="sprak-games-head"><h2>Välj ett spel</h2><p>Alla spel använder ord från <strong>${escapeHtml(deck.name)}</strong>.</p></header>
      <div class="sprak-game-grid">
        <button type="button" class="sprak-game-card" data-game="word"><span class="sprak-game-emoji">🔤</span><strong>Gissa ordet</strong><small>Gissa bokstäverna innan försöken tar slut.</small></button>
        <button type="button" class="sprak-game-card" data-game="memory"><span class="sprak-game-emoji">▦</span><strong>Memory</strong><small>Hitta paren som hör ihop.</small></button>
        <button type="button" class="sprak-game-card" data-game="race"><span class="sprak-game-emoji">🏎️</span><strong>Ord-race</strong><small>Byt fil och kör genom rätt översättning.</small></button>
      </div>
      <p class="sprak-small-note">Gissa ordet är ett bokstavsspel med samma typ av ledtrådar som hänga-gubbe, men utan någon hängningsbild.</p></div>`;
    host.querySelector('[data-action="home"]').addEventListener('click', renderHome);
    host.querySelectorAll('[data-game]').forEach((button) => button.addEventListener('click', () => startGame(button.dataset.game)));
  }
  function startGame(mode) {
    const words = activeDeck().words;
    if (words.length < 2) { notify('Lägg till minst två ord för att spela.'); return; }
    if (mode === 'word') return startWordGame();
    if (mode === 'memory') return startMemoryGame();
    if (mode === 'race') return startRaceGame();
  }
  function startWordGame() {
    const word = shuffle(activeDeck().words)[0];
    const answer = splitAlternatives(word.b)[0] || word.b;
    hangman = { word, answer, guessed: [], mistakes: 0, maxMistakes: 7, finished: false };
    renderWordGame();
  }
  function renderWordGame() {
    const game = hangman; currentView = 'game';
    const answer = game.answer;
    const letters = Array.from(answer);
    const solved = letters.every((letter) => !isLetter(letter) || game.guessed.includes(letterKey(letter)));
    if (solved) game.finished = true;
    if (game.mistakes >= game.maxMistakes) game.finished = true;
    const finishedText = solved ? 'Du klarade ordet!' : 'Försöken tog slut';
    const keyboard = keyboardForAnswer(answer).map((letter) => {
      const key = letterKey(letter);
      const used = game.guessed.includes(key);
      return `<button type="button" class="sprak-key${used ? ' is-used' : ''}" data-letter="${letter}" ${used || game.finished ? 'disabled' : ''}>${letter}</button>`;
    }).join('');
    host.innerHTML = `<div class="sprak-wrap"><div class="sprak-topline">${backButton()}<span class="sprak-step">GISSA ORDET</span></div><section class="sprak-panel">
      <div class="sprak-game-meta"><span>${escapeHtml(activeDeck().language1)}</span><span>${game.mistakes} / ${game.maxMistakes} fel</span></div><p class="sprak-game-prompt">Översätt: <strong>${escapeHtml(game.word.a)}</strong></p>
      <div class="sprak-letter-slots">${letters.map((letter) => `<span>${isLetter(letter) ? (game.guessed.includes(letterKey(letter)) || game.finished && solved ? escapeHtml(letter) : '&nbsp;') : escapeHtml(letter)}</span>`).join('')}</div>
      <div class="sprak-tries" aria-label="Återstående försök">${Array.from({ length: game.maxMistakes }, (_, index) => `<i class="${index < game.maxMistakes - game.mistakes ? 'is-on' : 'is-off'}"></i>`).join('')}</div>
      <div class="sprak-keyboard">${keyboard}</div>
      ${game.finished ? `<div class="sprak-feedback ${solved ? 'is-correct' : 'is-wrong'}">${finishedText} Rätt ord: <strong>${escapeHtml(answer)}</strong></div><button id="sprakWordAgain" class="sprak-button sprak-button-primary">Spela igen</button>` : ''}</section></div>`;
    host.querySelector('[data-action="home"]').addEventListener('click', renderHome);
    host.querySelectorAll('[data-letter]').forEach((button) => button.addEventListener('click', () => {
      const guessedLetter = letterKey(button.dataset.letter);
      game.guessed.push(guessedLetter);
      if (!Array.from(answer).some((letter) => isLetter(letter) && letterKey(letter) === guessedLetter)) game.mistakes++;
      renderWordGame();
    }));
    const again = doc.getElementById('sprakWordAgain'); if (again) again.addEventListener('click', startWordGame);
  }
  function startMemoryGame() {
    const pairs = shuffle(activeDeck().words).slice(0, Math.min(8, activeDeck().words.length));
    memory = { cards: shuffle(pairs.flatMap((word, index) => [
      { id: `${index}-a`, pair: index, text: word.a, side: 'a' },
      { id: `${index}-b`, pair: index, text: splitAlternatives(word.b)[0] || word.b, side: 'b' }
    ])), open: [], matched: [], moves: 0, lock: false };
    renderMemoryGame();
  }
  function renderMemoryGame() {
    currentView = 'game'; const game = memory;
    const finished = game.matched.length === game.cards.length;
    host.innerHTML = `<div class="sprak-wrap"><div class="sprak-topline">${backButton()}<span class="sprak-step">MEMORY</span></div><section class="sprak-panel"><div class="sprak-game-meta"><span>Hitta alla ordpar</span><span>${game.moves} drag</span></div>
      <div class="sprak-memory-grid">${game.cards.map((card) => {
        const open = game.open.includes(card.id) || game.matched.includes(card.id);
        return `<button type="button" class="sprak-memory-card${open ? ' is-open' : ''}${game.matched.includes(card.id) ? ' is-matched' : ''}" data-memory="${escapeHtml(card.id)}" ${open || game.lock ? 'disabled' : ''}><span>${open ? escapeHtml(card.text) : '?'}</span></button>`;
      }).join('')}</div>
      ${finished ? `<p class="sprak-feedback is-correct">Klart på ${game.moves} drag!</p><button id="sprakMemoryAgain" class="sprak-button sprak-button-primary">Spela igen</button>` : ''}</section></div>`;
    host.querySelector('[data-action="home"]').addEventListener('click', renderHome);
    host.querySelectorAll('[data-memory]').forEach((button) => button.addEventListener('click', () => {
      if (game.lock || game.open.length >= 2) return;
      const id = button.dataset.memory; if (game.open.includes(id)) return;
      game.open.push(id);
      if (game.open.length === 2) {
        game.moves++;
        const first = game.cards.find((card) => card.id === game.open[0]);
        const second = game.cards.find((card) => card.id === game.open[1]);
        if (first && second && first.pair === second.pair) {
          game.matched.push(first.id, second.id); game.open = [];
        } else {
          game.lock = true;
          renderMemoryGame();
          memoryTimeout = setTimeout(() => { game.open = []; game.lock = false; renderMemoryGame(); }, 750);
          return;
        }
      }
      renderMemoryGame();
    }));
    const again = doc.getElementById('sprakMemoryAgain'); if (again) again.addEventListener('click', startMemoryGame);
  }
  function startRaceGame() {
    stopGames();
    const available = activeDeck().words;
    const distinctTranslations = new Set(available.map((word) => normalise(splitAlternatives(word.b)[0] || word.b)));
    if (distinctTranslations.size < 3) { notify('Ord-race behöver minst tre olika översättningar.'); return; }
    const words = shuffle(available);
    racer = { words, lane: 1, score: 0, lives: 3, speed: 1.05, gate: null, last: 0, lastSpawn: 0, running: true, round: 0, feedback: 'Välj rätt översättning genom att byta fil.' };
    renderRaceGame();
    spawnRaceGate();
    if (typeof root.requestAnimationFrame === 'function') racerFrame = root.requestAnimationFrame(raceFrame);
  }
  function raceFrame(timestamp) {
    if (!racer || !racer.running) return;
    const game = racer;
    const delta = game.last ? Math.min(48, timestamp - game.last) : 16;
    game.last = timestamp;
    if (game.gate) {
      game.gate.y += delta * (0.12 + game.speed * 0.045);
      const gateNode = doc.getElementById('sprakRaceGate');
      if (gateNode) gateNode.style.top = `${game.gate.y}px`;
      if (game.gate.y >= 260) {
        const hit = game.lane === game.gate.correctLane;
        if (hit) {
          game.score += Math.round(100 * game.speed);
          game.speed = Math.min(3.2, game.speed + 0.12);
          game.feedback = 'Rätt! Du får upp farten. + poäng';
        } else {
          game.lives--;
          game.speed = Math.max(0.85, game.speed - 0.25);
          game.feedback = `Fel fil! Rätt svar var ${game.gate.correct}`;
        }
        game.gate = null;
        renderRaceHUD();
        if (game.lives <= 0) { endRaceGame(); return; }
        game.lastSpawn = timestamp;
      }
    } else if (timestamp - game.lastSpawn > 450) {
      spawnRaceGate();
    }
    racerFrame = root.requestAnimationFrame(raceFrame);
  }
  function spawnRaceGate() {
    if (!racer || !racer.running) return;
    const game = racer;
    const source = game.words[game.round % game.words.length]; game.round++;
    const correct = splitAlternatives(source.b)[0] || source.b;
    const sourceKey = normalise(correct);
    const alternatives = shuffle(game.words.filter((word) => {
      const translation = splitAlternatives(word.b)[0] || word.b;
      return normalise(translation) !== sourceKey;
    })).map((word) => splitAlternatives(word.b)[0] || word.b)
      .filter((translation, index, list) => list.findIndex((other) => normalise(other) === normalise(translation)) === index)
      .slice(0, 2);
    const options = shuffle([correct, ...alternatives]);
    game.gate = { source, options, correct, correctLane: options.indexOf(correct), y: -70 };
    const question = doc.getElementById('sprakRaceQuestion'); if (question) question.textContent = `Översätt: ${source.a}`;
    const gate = doc.getElementById('sprakRaceGate');
    if (gate) {
      gate.innerHTML = options.map((option, lane) => `<span class="sprak-race-word" style="left:${lane * 33.3333}%">${escapeHtml(option)}</span>`).join('');
      gate.style.top = '-70px';
    }
  }
  function renderRaceHUD() {
    if (!racer) return;
    const score = doc.getElementById('sprakRaceScore'); if (score) score.textContent = String(racer.score);
    const lives = doc.getElementById('sprakRaceLives'); if (lives) lives.textContent = '♥'.repeat(racer.lives) + '♡'.repeat(3 - racer.lives);
    const speed = doc.getElementById('sprakRaceSpeed'); if (speed) speed.textContent = `${racer.speed.toFixed(1)}×`;
    const feedback = doc.getElementById('sprakRaceFeedback'); if (feedback) feedback.textContent = racer.feedback;
    const car = doc.getElementById('sprakRaceCar'); if (car) car.style.left = `${racer.lane * 33.3333 + 16.6667}%`;
  }
  function setRaceLane(next) {
    if (!racer || !racer.running) return;
    racer.lane = Math.max(0, Math.min(2, racer.lane + next));
    renderRaceHUD();
  }
  function endRaceGame() {
    if (!racer) return;
    racer.running = false;
    if (racerFrame != null && typeof root.cancelAnimationFrame === 'function') root.cancelAnimationFrame(racerFrame);
    racerFrame = null;
    const result = racer.score;
    host.innerHTML = `<div class="sprak-wrap"><section class="sprak-panel sprak-result-panel"><div class="sprak-result-icon">🏁</div><h2>Race klart!</h2><p class="sprak-result-score">${result} poäng</p><p>Du tog dig igenom ${racer.round - 1} ord.</p><div class="sprak-button-row"><button class="sprak-button sprak-button-muted" id="sprakRaceBack">Spelmeny</button><button class="sprak-button sprak-button-primary" id="sprakRaceAgain">Kör igen</button></div></section></div>`;
    doc.getElementById('sprakRaceBack').addEventListener('click', renderGames);
    doc.getElementById('sprakRaceAgain').addEventListener('click', startRaceGame);
  }
  function renderRaceGame() {
    currentView = 'game';
    host.innerHTML = `<div class="sprak-wrap"><div class="sprak-topline">${backButton()}<span class="sprak-step">ORD-RACE</span></div><section class="sprak-panel"><div class="sprak-race-hud"><span>Poäng <strong id="sprakRaceScore">0</strong></span><span>Liv <strong id="sprakRaceLives">♥♥♥</strong></span><span>Fart <strong id="sprakRaceSpeed">1.1×</strong></span></div><p id="sprakRaceQuestion" class="sprak-race-question">Förbered dig…</p>
      <div class="sprak-race-track" id="sprakRaceTrack"><div class="sprak-race-lanes"><i></i><i></i></div><div class="sprak-race-gate" id="sprakRaceGate"></div><div class="sprak-race-car" id="sprakRaceCar" aria-label="Din bil">🚗</div><div class="sprak-race-finish"></div></div>
      <p id="sprakRaceFeedback" class="sprak-race-feedback" aria-live="polite">Byt fil för att köra igenom rätt översättning.</p><div class="sprak-lane-controls"><button type="button" id="sprakLaneLeft" aria-label="Byt till vänster fil">← Vänster</button><button type="button" id="sprakLaneRight" aria-label="Byt till höger fil">Höger →</button></div><p class="sprak-small-note">Du kan också använda vänster- och högerpilarna på tangentbordet.</p></section></div>`;
    host.querySelector('[data-action="home"]').addEventListener('click', renderHome);
    doc.getElementById('sprakLaneLeft').addEventListener('click', () => setRaceLane(-1));
    doc.getElementById('sprakLaneRight').addEventListener('click', () => setRaceLane(1));
    renderRaceHUD();
  }

  function renderManage() {
    currentView = 'manage'; stopGames();
    const deck = activeDeck();
    host.innerHTML = `<div class="sprak-wrap"><div class="sprak-topline">${backButton()}<span class="sprak-step">MINA ORDLISTOR</span></div>
      <section class="sprak-panel"><h2>Skapa en ordlista</h2><p class="sprak-help">Välj ett namn och vilka språk du tränar mellan.</p>
      <form id="sprakCreateDeck" class="sprak-form-grid"><label class="sprak-field"><span>Namn på ordlistan</span><input id="sprakNewDeckName" maxlength="48" required placeholder="Till exempel Djur"></label><div class="sprak-config-grid"><label class="sprak-field"><span>Språk 1</span><input id="sprakNewLang1" maxlength="24" value="Svenska" required></label><label class="sprak-field"><span>Språk 2</span><input id="sprakNewLang2" maxlength="24" value="Tyska" required></label></div><button class="sprak-button sprak-button-primary" type="submit">Skapa ordlista</button></form></section>
      <section class="sprak-panel"><h2>Lägg till ord manuellt</h2><p class="sprak-help">Aktiv ordlista: <strong>${escapeHtml(deck.name)}</strong>. ${deck.builtin ? 'Skapa en egen ordlista för att lägga till egna ord.' : 'Skriv ett ord på varje språk.'}</p>
      ${deck.builtin ? '<button class="sprak-button sprak-button-muted" type="button" data-action="create-first">Skapa egen ordlista</button>' : `<form id="sprakAddWord" class="sprak-form-grid"><div class="sprak-config-grid"><label class="sprak-field"><span>${escapeHtml(deck.language1)}</span><input id="sprakManualA" maxlength="160" required placeholder="apa"></label><label class="sprak-field"><span>${escapeHtml(deck.language2)}</span><input id="sprakManualB" maxlength="160" required placeholder="Affe"></label></div><button class="sprak-button sprak-button-primary" type="submit">＋ Lägg till ord</button></form>`}</section>
      <section class="sprak-panel"><h2>Importera ordlista</h2><p class="sprak-help">Välj en JSON- eller textfil. Textfiler kan ha ett ordpar per rad med formatet <code>apa#affe</code>.</p>
      <label class="sprak-field"><span>JSON / TXT-fil</span><input id="sprakImportFile" type="file" accept=".json,.txt,application/json,text/plain"></label><div class="sprak-button-row"><button class="sprak-button sprak-button-primary" id="sprakImportButton" type="button">Importera fil</button><button class="sprak-button sprak-button-muted" id="sprakImportExample" type="button">Visa JSON-format</button></div><pre class="sprak-code-example" id="sprakImportFormat" hidden>{
  "name": "Djur",
  "language1": "Svenska",
  "language2": "Tyska",
  "cards": [
    { "language1": "apa", "language2": "Affe" },
    { "language1": "katt", "language2": "Katze" }
  ]
}</pre><p id="sprakImportStatus" class="sprak-feedback" aria-live="polite"></p></section>
      <section class="sprak-panel"><div class="sprak-panel-heading"><div><h2>Aktiv ordlista</h2><p>${deck.words.length} ord och fraser</p></div>${!deck.builtin ? '<button type="button" class="sprak-button sprak-button-danger" id="sprakDeleteDeck">Ta bort listan</button>' : ''}</div>
      ${deck.builtin ? '<p class="sprak-help">Den inbyggda boken kan användas direkt men ändras inte här.</p>' : `<div class="sprak-word-list">${deck.words.map((word, index) => `<div><span>${escapeHtml(word.a)}</span><b>${escapeHtml(word.b)}</b><button type="button" data-remove-word="${index}" aria-label="Ta bort ${escapeHtml(word.a)}">×</button></div>`).join('') || '<p class="sprak-empty">Listan är tom än så länge.</p>'}</div><div class="sprak-button-row"><button id="sprakExportDeck" class="sprak-button sprak-button-muted" type="button">Exportera JSON</button></div>`}</section>
      </div>`;
    host.querySelector('[data-action="home"]').addEventListener('click', renderHome);
    const createForm = doc.getElementById('sprakCreateDeck');
    createForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const name = doc.getElementById('sprakNewDeckName').value.trim();
      const lang1 = doc.getElementById('sprakNewLang1').value.trim();
      const lang2 = doc.getElementById('sprakNewLang2').value.trim();
      if (!name || !lang1 || !lang2) return;
      const deck = { id: randomId(), name, language1: lang1, language2: lang2, words: [] };
      saved.decks.push(deck); setDeck(deck.id); notify('Ordlistan skapades.'); renderManage();
    });
    const createFirst = host.querySelector('[data-action="create-first"]');
    if (createFirst) createFirst.addEventListener('click', () => doc.getElementById('sprakNewDeckName').focus());
    const addForm = doc.getElementById('sprakAddWord');
    if (addForm) addForm.addEventListener('submit', (event) => {
      event.preventDefault(); const word = { a: cleanWord(doc.getElementById('sprakManualA').value), b: cleanWord(doc.getElementById('sprakManualB').value) };
      if (!word.a || !word.b) return;
      if (deck.words.some((item) => normalise(item.a) === normalise(word.a) && normalise(item.b) === normalise(word.b))) { notify('Det ordparet finns redan.'); return; }
      deck.words.push(word); save(); renderManage(); notify('Ordet lades till.');
    });
    doc.getElementById('sprakImportButton').addEventListener('click', importSelectedFile);
    doc.getElementById('sprakImportExample').addEventListener('click', () => { const node = doc.getElementById('sprakImportFormat'); node.hidden = !node.hidden; });
    host.querySelectorAll('[data-remove-word]').forEach((button) => button.addEventListener('click', () => {
      const index = Number(button.dataset.removeWord); if (!Number.isInteger(index)) return;
      deck.words.splice(index, 1); save(); renderManage();
    }));
    const del = doc.getElementById('sprakDeleteDeck');
    if (del) del.addEventListener('click', () => {
      if (!root.confirm('Ta bort ordlistan och alla dess ord?')) return;
      saved.decks = saved.decks.filter((item) => item.id !== deck.id); setDeck(BUILTIN_DECK.id); renderManage();
    });
    const exportButton = doc.getElementById('sprakExportDeck');
    if (exportButton) exportButton.addEventListener('click', exportDeck);
  }
  async function importSelectedFile() {
    const input = doc.getElementById('sprakImportFile');
    const status = doc.getElementById('sprakImportStatus');
    const file = input && input.files && input.files[0];
    if (!file) { status.className = 'sprak-feedback is-wrong'; status.textContent = 'Välj en fil först.'; return; }
    try {
      const parsed = parseImport(await file.text(), file.name.replace(/\.[^.]+$/, ''));
      const deck = { id: randomId(), name: parsed.name, language1: parsed.language1, language2: parsed.language2, words: parsed.words };
      saved.decks.push(deck); setDeck(deck.id); notify(`${deck.words.length} ord importerades.`); renderManage();
    } catch (error) {
      status.className = 'sprak-feedback is-wrong'; status.textContent = error.message || 'Kunde inte läsa filen.';
    }
  }
  function exportDeck() {
    const deck = activeDeck();
    const payload = { version: 1, name: deck.name, language1: deck.language1, language2: deck.language2,
      cards: deck.words.map((word) => ({ language1: word.a, language2: word.b })) };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const anchor = doc.createElement('a');
    anchor.href = url; anchor.download = `${deck.name.toLowerCase().replace(/[^a-z0-9åäö-]+/g, '-') || 'ordlista'}.json`;
    doc.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
  }

  doc.addEventListener('keydown', (event) => {
    if (currentView !== 'game' || !racer || !racer.running || /input|textarea|select/i.test(event.target && event.target.tagName || '')) return;
    if (event.key === 'ArrowLeft' || event.key.toLowerCase() === 'a') { event.preventDefault(); setRaceLane(-1); }
    if (event.key === 'ArrowRight' || event.key.toLowerCase() === 'd') { event.preventDefault(); setRaceLane(1); }
  });

  root.sprakMeny = renderHome;
  root.__pluggaLanguageV56 = {
    parseImport,
    getDecks: () => decks().map((deck) => ({ id: deck.id, name: deck.name, count: deck.words.length })),
    getActiveDeck: () => ({ ...activeDeck(), words: activeDeck().words.slice() }),
    open: renderHome
  };
  renderHome();
})(typeof window !== 'undefined' ? window : globalThis);

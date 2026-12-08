/* Flashcards v5.5 – stabilitet och fusksäkring för Tävla.
   Ligger sist och rör inte den befintliga spellogiken:
   1. Svarsrutan i Tävla (#tSvar) går inte att klistra in eller dra in text i.
   2. Skärmen hålls tänd under en pågående match så att mobiler inte somnar och tappar anslutningen.
   3. Värden varnas om fliken stängs eller laddas om mitt i en match. */
(function () {
  'use strict';

  window.FLASHCARDS_VERSION = '5.7';

  // Allt ska visa samma version, även om en äldre fil skulle skriva över märket.
  const stampVersion = () => {
    const badge = document.getElementById('v41-badge');
    if (badge) badge.textContent = 'Flashcards v5.7';
    document.title = 'Flashcards v5.7 — plugga, tävla och skriv';
  };
  stampVersion();
  setTimeout(stampVersion, 1500);

  // ---- 1. Ingen inklistring i svarsrutan ----------------------------------
  const BLOCKED_INPUT = new Set(['insertFromPaste', 'insertFromPasteAsQuotation', 'insertFromDrop', 'insertFromYank']);
  const JUMP_LIMIT = 60; // fler tecken än så på en gång räknas inte som skrivande
  const lastValue = new WeakMap();
  let noteTimer = null;

  const isAnswerBox = el => !!el && el.id === 'tSvar';

  function showNote(box) {
    try {
      let note = document.getElementById('v48-paste-note');
      if (!note) {
        note = document.createElement('p');
        note.id = 'v48-paste-note';
        note.setAttribute('role', 'status');
        note.style.cssText = 'margin:6px 0 0;font-size:12px;color:#9a3412';
        box.insertAdjacentElement('afterend', note);
      }
      note.textContent = 'Det går inte att klistra in här. Skriv svaret själv.';
      clearTimeout(noteTimer);
      noteTimer = setTimeout(() => { const n = document.getElementById('v48-paste-note'); if (n) n.remove(); }, 3500);
    } catch (e) { /* bara en hjälptext */ }
  }

  function block(e) {
    if (!isAnswerBox(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    showNote(e.target);
  }

  document.addEventListener('paste', block, true);
  document.addEventListener('drop', block, true);
  document.addEventListener('dragover', e => { if (isAnswerBox(e.target)) e.preventDefault(); }, true);

  document.addEventListener('beforeinput', e => {
    if (isAnswerBox(e.target) && BLOCKED_INPUT.has(e.inputType)) block(e);
  }, true);

  document.addEventListener('keydown', e => {
    if (!isAnswerBox(e.target)) return;
    const key = String(e.key || '').toLowerCase();
    if (((e.ctrlKey || e.metaKey) && key === 'v') || (e.shiftKey && key === 'insert')) block(e);
  }, true);

  document.addEventListener('focusin', e => {
    if (isAnswerBox(e.target)) lastValue.set(e.target, e.target.value);
  }, true);

  // Reservspärr för tangentbord och appar som lägger in text utan att skicka en paste-händelse.
  document.addEventListener('input', e => {
    const box = e.target;
    if (!isAnswerBox(box)) return;
    const before = lastValue.has(box) ? lastValue.get(box) : '';
    const grew = box.value.length - before.length;
    if (grew > JUMP_LIMIT && e.inputType !== 'insertCompositionText') {
      e.stopImmediatePropagation();
      box.value = before;
      showNote(box);
      return;
    }
    lastValue.set(box, box.value);
  }, true);

  // ---- 2. Håll skärmen tänd under en match --------------------------------
  let wakeLock = null;
  const inMatch = () => {
    try { return typeof T !== 'undefined' && !!T && !!T.roll && T.roll !== 'spectator' && !!T.fas && T.fas !== 'slut'; }
    catch (e) { return false; }
  };

  async function syncWakeLock() {
    try {
      if (!navigator.wakeLock) return;
      const want = inMatch() && document.visibilityState === 'visible';
      if (want && !wakeLock) {
        const lock = await navigator.wakeLock.request('screen');
        wakeLock = lock;
        lock.addEventListener('release', () => { if (wakeLock === lock) wakeLock = null; });
      } else if (!want && wakeLock) {
        const lock = wakeLock;
        wakeLock = null;
        await lock.release();
      }
    } catch (e) { wakeLock = null; /* inte tillåtet just nu – försöker igen vid nästa varv */ }
  }
  setInterval(syncWakeLock, 5000);
  document.addEventListener('visibilitychange', syncWakeLock);

  // ---- 3. Varning vid avbruten match för värden ---------------------------
  window.addEventListener('beforeunload', e => {
    try {
      if (typeof T !== 'undefined' && T && T.roll === 'host' && ['runda', 'ratta', 'visar'].includes(T.fas)) {
        e.preventDefault();
        e.returnValue = '';
      }
    } catch (err) { /* ingen varning */ }
  });
})();

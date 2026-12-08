/* Plugga v5.5 – live inlämningsstatus för tävlingar.
   Värden avgör när ett svar är mottaget; alla deltagare ser samma status. */
'use strict';

function tProgressData() {
  if (!T || T.roll !== 'host') return [];
  const roster = Array.isArray(T.roundPlayers) ? T.roundPlayers : tSpelare().map(s => ({ id:s.id, namn:s.namn }));
  return roster.slice(0, 30).map(player => {
    // In team formats, every member's tile turns green only after the whole team
    // has unanimously approved and locked the shared answer.
    const teamId = T.format && T.format !== 'solo' && T.playerTeams && T.playerTeams[player.id];
    const team = teamId && T.teams && T.teams[teamId];
    const hasAnswer = Object.prototype.hasOwnProperty.call(T.svar || {}, player.id);
    const text = hasAnswer ? String(T.svar[player.id] || '').trim() : '';
    return {
      id:String(player.id || ''),
      namn:String(player.namn || 'Spelare').slice(0, 32),
      locked:team ? team.submitted === true : hasAnswer && text.length > 0
    };
  });
}

function tProgressRita(players) {
  const target = document.getElementById('tSvarProgress');
  if (!target) return;
  const rows = (Array.isArray(players) ? players : (T && T.progressPlayers) || [])
    .slice(0, 30)
    .filter(p => p && typeof p.namn === 'string')
    .map(p => ({ namn:String(p.namn).slice(0, 32), locked:p.locked === true }));
  const locked = rows.filter(p => p.locked).length;
  const pills = rows.map(p => {
    const status = p.locked ? 'Svar inlämnat och låst' : 'Har inte låst in ett svar';
    return '<span class="t-progress-pill' + (p.locked ? ' is-locked' : '') + '" aria-label="' + esc(p.namn + ': ' + status) + '">' + esc(p.namn) + '</span>';
  }).join('');
  target.innerHTML = '<div class="t-progress"><div class="t-progress-head"><span>Svarsinlämning</span><span>' + locked + ' av ' + rows.length + ' låsta</span></div><div class="t-progress-list" role="group" aria-label="Deltagarnas svarstatus">' + (pills || '<span style="font-size:12px;color:#6A6558">Väntar på deltagare…</span>') + '</div></div>';
}

function tSkickaProgress() {
  if (!T || T.roll !== 'host' || T.fas !== 'runda') return;
  const players = tProgressData();
  T.progressPlayers = players;
  tProgressRita(players);
  tSand({ t:'progress', nr:T.nr, players });
}

// Keep the corner badge and page title in sync with the current release.
(function stampPlugga57() {
  window.FLASHCARDS_VERSION = '5.8';
  const stamp = () => {
    const badge = document.getElementById('v41-badge');
    if (badge) badge.textContent = 'Flashcards v5.8';
    document.title = 'Flashcards v5.8 — plugga, tävla och skriv';
  };
  stamp();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', stamp, { once:true });
})();

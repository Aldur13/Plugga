const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const addon = fs.readFileSync(path.join(root, 'flashcards-v41.js'), 'utf8');
const migration = fs.readFileSync(path.join(root, 'supabase', 'v4.1-match-history.sql'), 'utf8');

test('v4.1 add-on is loaded and exposes the current version badge', () => {
  assert.match(app, /<script src="flashcards-v41\.js(?:\?[^\"]*)?"><\/script>/);
  assert.match(addon, /const VERSION = '5\.7'/);
  assert.match(addon, /badge\.textContent='Flashcards v'\+VERSION/);
  assert.ok(app.indexOf('flashcards-v55-tournament-status.js?') > app.indexOf('flashcards-v49-writing.js?'));
});

test('all requested team sizes are offered and require a complete 2-team lobby', () => {
  for (const format of ['2v2', '4v4', '8v8', '12v12']) assert.ok(addon.includes(`value="${format}"`));
  assert.match(addon, /const needed=T\.format&&T\.format!=='solo'\?T\.teamSize\*2:2/);
  assert.match(addon, /players\.length===needed/);
  assert.match(addon, /team\.members\.every\(pid=>team\.approvals\[pid\]\)/);
  assert.match(addon, /if\(typeof tSkickaProgress==='function'\)tSkickaProgress\(\)/);
});

test('team match results preserve AI judge rationales and per-team IDs', () => {
  assert.match(addon, /judgeMeta=r\.judgeMeta\|\|null/);
  assert.match(addon, /return \{id:d\.id,namn:d\.namn,svar:d\.text,poang:b\?b\.poang:1/);
  assert.match(addon, /motivering:b\?b\.motivering:''/);
  assert.match(addon, /tab,sok,judgeMeta,format:T\.format/);
});

test('spectators have a separate role and receive live-only answer updates', () => {
  assert.match(addon, /Observatörsinloggning/);
  assert.match(addon, /window\.v41JoinRole='spectator'/);
  assert.match(app, /state\.spectator\?\(state\.token\?\{t:'spectate-resume'/);
  assert.match(addon, /m\.t==='live'/);
  assert.match(addon, /if\(T\.roll!=='spectator'\)return false/);
});

test('team edits are host-authoritative and edits clear previous approvals', () => {
  assert.match(addon, /m\.t==='team-edit'.*expected===m\.teamId/s);
  assert.match(addon, /team\.approvals=\{\};team\.submitted=false/);
  assert.match(addon, /team\.members\.every\(pid=>team\.approvals\[pid\]\)/);
  assert.match(addon, /if\(typeof tSkickaProgress==='function'\)tSkickaProgress\(\)/);
});

test('team match results preserve AI judge rationales and per-team IDs', () => {
  assert.match(addon, /judgeMeta=r\.judgeMeta\|\|null/);
  assert.match(addon, /return \{id:d\.id,namn:d\.namn,svar:d\.text,poang:b\?b\.poang:1/);
  assert.match(addon, /motivering:b\?b\.motivering:''/);
  assert.match(addon, /tab,sok,judgeMeta,format:T\.format/);
});

test('public history requires host consent, per-player consent and an authenticated host', () => {
  assert.match(addon, /state\.historyConsent!==true/);
  assert.match(addon, /p\.historyConsent===true/);
  assert.match(addon, /window\.flashcardsGetAccessToken/);
  assert.match(migration, /for insert\s+to authenticated/i);
  assert.match(migration, /owner_id = auth\.uid\(\)/i);
  assert.match(migration, /public_match_history/);
  assert.match(migration, /grant select on public\.public_match_history to anon, authenticated/i);
  assert.doesNotMatch(migration, /grant select on table public\.match_history/i);
});

test('public history uses anonymous participant labels and strips common contact details', () => {
  assert.match(addon, /Spelare '\+\(aliases\.size\+1\)/);
  assert.match(addon, /e-post borttagen/);
  assert.match(addon, /telefonnummer borttaget/);
  assert.match(addon, /länk borttagen/);
});

test('team state resets each round and team standings accumulate across rounds', () => {
  assert.match(app, /if\(T\.teams\)Object\.values\(T\.teams\)\.forEach\(team=>\{team\.text='';team\.approvals=\{\};team\.submitted=false/);
  assert.match(addon, /prior\.summa\|\|0\)\+\(r\?r\.summa:0\)/);
});

test('spectator reconnection keeps the observer token briefly after a disconnect', () => {
  assert.match(addon, /spectate-resume/);
  assert.match(addon, /s\.bortTimer=setTimeout\(\(\)=>\{if\(T&&T\.spectators/);
  assert.match(addon, /90000/);
});


test('spectators require host permission and public history consent is optional for playing', () => {
  assert.match(addon, /if\(!T\.allowSpectators\).*Värden har inte aktiverat åskådare/s);
  assert.match(addon, /Tillåt åskådare att se alla utkast live/);
  assert.match(addon, /window\.v41PendingConsent=!!\$v\('v41-player-consent-check'\)\.checked/);
  assert.doesNotMatch(addon, /Du måste godkänna offentlig, anonym matchhistorik för att delta/);
  assert.match(addon, /state\.historyConsent!==true.*Inte publicerad: värden har inte godkänt offentlig historik/s);
  assert.match(addon, /Inte publicerad: ingen deltagare har godkänt/);
});

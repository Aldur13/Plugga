const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('Plugga has a Geografi tab that loads geografi/ in a frame', () => {
  const html = read('index.html');
  assert.match(html, /id="m-geo"[^>]*>Geografi</);
  assert.match(html, /id="modGeo"/);
  assert.match(html, /\['geo','modGeo'\]/);
  assert.match(html, /src="geografi\/index\.html"/);
});

test('every local file referenced by geografi/index.html exists and no CDN is required', () => {
  const html = read('geografi/index.html');
  const refs = [...html.matchAll(/(?:src|href)="([^"#]+)"/g)].map(m => m[1]);
  for (const r of refs) {
    if (/^https?:/.test(r)) continue;
    assert.ok(fs.existsSync(path.join(ROOT, 'geografi', r.split('?')[0])), 'missing ' + r);
  }
  assert.doesNotMatch(html, /unpkg\.com|cdn\.jsdelivr\.net/);
  assert.ok(fs.existsSync(path.join(ROOT, 'geografi/vendor/countries-50m.json')));
});

test('geografi multiplayer uses TURN-enabled PeerJS options and writes to the debug log', () => {
  const app = read('geografi/assets/app.js');
  const log = read('geografi/assets/felsok-logg.js');
  assert.match(app, /new Peer\(peerId,peerOpts\(\)\)/);
  assert.match(app, /new Peer\(peerOpts\(\)\)/);
  assert.match(log, /turn:eu-0\.turn\.peerjs\.com/);
  assert.match(app, /vendor\/countries-50m\.json/);
});

test('Tävla uses TURN servers and a short WebRTC timeout before falling back to Realtime', () => {
  const html = read('index.html');
  assert.match(html, /turn:eu-0\.turn\.peerjs\.com:3478/);
  assert.match(html, /if\(state\.retries>=1\)\{if\(tRealtimeJoin\(state\)\)return;\}/);
  assert.match(html, /function tLoggVisa\(/);
});

test('Geografi view shares the Plugga v5.8 release badge and cache keys', () => {
  const html = fs.readFileSync(path.join(ROOT, 'geografi/index.html'), 'utf8');
  assert.match(html, /<title>Plugga v5\.8 — Geografi<\/title>/);
  assert.match(html, /<span class=\"version-pill\">PLUGGA v5\.8<\/span>/);
  assert.match(html, /assets\/app\.js\?v=5\.8-/);
});

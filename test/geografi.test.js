const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('Plugga has a Geografi tab that loads geografi/ in a frame', () => {
  const html = read('index.html');
  assert.match(html, /id="m-geo"[^>]*>Geografi</);
  assert.match(html, /id="modGeo"/);
  assert.match(html, /\['geo','modGeo'\]/);
  assert.match(html, /src="geografi\/index\.html"/);
});

test('every local geography asset exists and Supabase has a secondary CDN', () => {
  const html = read('geografi/index.html');
  const refs = [...html.matchAll(/(?:src|href)="([^"#]+)"/g)].map(m => m[1]);
  for (const r of refs) {
    if (/^https?:/.test(r)) continue;
    assert.ok(fs.existsSync(path.join(ROOT, 'geografi', r.split('?')[0])), 'missing ' + r);
  }
  assert.match(html, /cdn\\.jsdelivr\\.net\\/npm\\/@supabase\\\/supabase-js@2/);\n  assert.match(html, /unpkg\\.com\\\/@supabase\\\/supabase-js@2/);
  assert.ok(fs.existsSync(path.join(ROOT, 'geografi/vendor/countries-50m.json')));
});

test('geografi multiplayer uses Supabase Realtime rooms and writes to the debug log', () => {
  const app = read('geografi/assets/app.js');
  const log = read('geografi/assets/felsok-logg.js');
  assert.match(app, /new RumPeer\(peerId\)/);
  assert.match(app, /new RumPeer\(\)/);
  assert.ok(log.includes('glog'));
  assert.match(app, /vendor\/countries-50m\.json/);
});

test('Tävla uses TURN servers and a short WebRTC timeout before falling back to Realtime', () => {
  const html = read('index.html');
  assert.match(html, /turn:eu-0\.turn\.peerjs\.com:3478/);
  assert.match(html, /if\(state\.retries>=1\)\{if\(tRealtimeJoin\(state\)\)return;\}/);
  assert.match(html, /function tLoggVisa\(/);
});

test('Geografi view shares the Plugga v6.0 release badge and cache keys', () => {
  const html = fs.readFileSync(path.join(ROOT, 'geografi/index.html'), 'utf8');
  assert.match(html, /<title>Plugga v6\.0 — Geografi<\/title>/);
  assert.match(html, /<span class=\"version-pill\">PLUGGA v6\.0<\/span>/);
  assert.match(html, /assets\/app\.js\?v=6\.0-/);
});

test('geography solo v5.8 wrapper calls the captured original round function', () => {
  const app = read('geografi/assets/app.js');
  assert.match(app, /const baseBeginSoloRound58 = beginSoloRound;/);
  assert.match(app, /if\(!game\)return baseBeginSoloRound58\(\);/);
  assert.match(app, /baseBeginSoloRound58\(\);/);
});

test('geography host rejects rooms above 30 players including the host', () => {
  const app = read('geografi/assets/app.js');
  assert.match(app, /const MAX_GEO_PLAYERS = 30;/);
  assert.match(app, /state\.hostState\.players\.length >= MAX_GEO_PLAYERS/);
  assert.match(app, /max 30 personer inklusive värden/);
});

test('Supabase geography transport routes a guest message to host and a host reply back', async () => {
  const source = read('geografi/assets/rum-net.js');
  const rooms = new Map();
  const client = {
    channel(topic) {
      const handlers = new Map();
      const channel = {
        topic,
        on(type, options, fn) {
          handlers.set(type + ':' + options.event, fn);
          return channel;
        },
        subscribe(callback) {
          setTimeout(() => callback('SUBSCRIBED'), 0);
          return channel;
        },
        track() { return Promise.resolve('ok'); },
        send(message) {
          const payload = message.payload;
          for (const other of rooms.get(topic) || []) {
            if (other !== channel) {
              const handler = other.handlers.get('broadcast:' + message.event);
              if (handler) setTimeout(() => handler({ payload }), 0);
            }
          }
          return Promise.resolve('ok');
        },
        presenceState() { return {}; },
        handlers,
      };
      if (!rooms.has(topic)) rooms.set(topic, []);
      rooms.get(topic).push(channel);
      return channel;
    },
    removeChannel(channel) {
      const list = rooms.get(channel.topic) || [];
      const next = list.filter(item => item !== channel);
      rooms.set(channel.topic, next);
      return Promise.resolve('ok');
    }
  };
  const context = {
    window: { supabase: { createClient: () => client } },
    Math, Date, Map, Promise, setTimeout, clearTimeout, setInterval, clearInterval,
  };
  context.window.window = context.window;
  vm.runInNewContext(source, context, { filename: 'rum-net.js' });
  const host = new context.window.RumPeer('plugga-test-room');
  let guest;
  try {
    const hostReady = new Promise((resolve, reject) => {
      host.on('open', resolve);
      setTimeout(() => reject(new Error('host subscription timeout')), 500);
    });
    await hostReady;
    const hostReceived = new Promise((resolve, reject) => {
      host.on('connection', conn => {
        conn.on('data', data => {
          resolve(data);
          conn.send({ type: 'pong', ok: true });
        });
      });
      setTimeout(() => reject(new Error('host message timeout')), 1000);
    });
    guest = new context.window.RumPeer();
    const guestConnection = guest.connect('plugga-test-room');
    const guestReceived = new Promise((resolve, reject) => {
      guestConnection.on('open', () => guestConnection.send({ type: 'ping', value: 42 }));
      guestConnection.on('data', resolve);
      setTimeout(() => reject(new Error('guest reply timeout')), 1500);
    });
    assert.deepEqual(await hostReceived, { type: 'ping', value: 42 });
    assert.deepEqual(await guestReceived, { type: 'pong', ok: true });
  } finally {
    if (guest) guest.destroy();
    host.destroy();
  }
});


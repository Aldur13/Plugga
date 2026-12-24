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

test('local Geography assets exist and the Supabase CDN has a secondary source', () => {
  const html = read('geografi/index.html');
  const refs = [...html.matchAll(/(?:src|href)="([^"#]+)"/g)].map(m => m[1]);
  for (const ref of refs) {
    if (/^https?:/.test(ref)) continue;
    assert.ok(fs.existsSync(path.join(ROOT, 'geografi', ref.split('?')[0])), 'missing ' + ref);
  }
  assert.match(html, /cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@2/);
  assert.match(html, /unpkg\.com\/@supabase\/supabase-js@2/);
  assert.ok(fs.existsSync(path.join(ROOT, 'geografi/vendor/countries-50m.json')));
});

test('Geography multiplayer is wired to the Supabase Realtime adapter', () => {
  const app = read('geografi/assets/app.js');
  const log = read('geografi/assets/felsok-logg.js');
  assert.match(app, /new RumPeer\(peerId\)/);
  assert.match(app, /new RumPeer\(\)/);
  assert.match(app, /loadRealtimeTransport/);
  assert.ok(log.includes('glog'));
  assert.match(app, /vendor\/countries-50m\.json/);
});

test('Tävla keeps its independent PeerJS TURN and Realtime fallback flow', () => {
  const html = read('index.html');
  assert.match(html, /turn:eu-0\.turn\.peerjs\.com:3478/);
  assert.match(html, /if\(state\.retries>=1\)\{if\(tRealtimeJoin\(state\)\)return;\}/);
  assert.match(html, /function tLoggVisa\(/);
});

test('Geography ships consistent Plugga v6.0 metadata and cache keys', () => {
  const html = read('geografi/index.html');
  assert.match(html, /<title>Plugga v6\.0 — Geografi<\/title>/);
  assert.match(html, /<span class="version-pill">PLUGGA v6\.0<\/span>/);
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

test('Supabase geography transport routes a guest message to host and host reply back', async () => {
  const source = read('geografi/assets/rum-net.js');
  const rooms = new Map();
  const client = {
    channel(topic) {
      const handlers = new Map();
      const channel = {
        topic,
        handlers,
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
        presenceState() { return {}; }
      };
      if (!rooms.has(topic)) rooms.set(topic, []);
      rooms.get(topic).push(channel);
      return channel;
    },
    removeChannel(channel) {
      const channels = rooms.get(channel.topic) || [];
      rooms.set(channel.topic, channels.filter(item => item !== channel));
      return Promise.resolve('ok');
    }
  };
  const context = {
    window: { supabase: { createClient: () => client } },
    Math, Date, Map, Promise, setTimeout, clearTimeout, setInterval, clearInterval
  };
  context.window.window = context.window;
  vm.runInNewContext(source, context, { filename: 'rum-net.js' });

  const host = new context.window.RumPeer('plugga-test-room');
  let guest;
  try {
    await new Promise((resolve, reject) => {
      host.on('open', resolve);
      setTimeout(() => reject(new Error('host subscription timeout')), 500);
    });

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

    const ping = await hostReceived;
    assert.equal(ping.type, 'ping');
    assert.equal(ping.value, 42);
    const pong = await guestReceived;
    assert.equal(pong.type, 'pong');
    assert.equal(pong.ok, true);
  } finally {
    if (guest) guest.destroy();
    host.destroy();
  }
});


test('Realtime adapter reports synchronous channel creation errors after listeners attach', async () => {
  const context = {
    window: {
      supabase: {
        createClient: () => ({
          channel: () => { throw new Error('channel creation failed'); }
        })
      }
    },
    Math, Date, Map, Promise, setTimeout, clearTimeout, setInterval, clearInterval
  };
  context.window.window = context.window;
  vm.runInNewContext(read('geografi/assets/rum-net.js'), context, { filename: 'rum-net.js' });
  const peer = new context.window.RumPeer('plugga-sync-error-room');
  try {
    const error = await new Promise((resolve, reject) => {
      peer.on('error', resolve);
      setTimeout(() => reject(new Error('synchronous channel error was not reported')), 500);
    });
    assert.equal(error.type, 'network');
    assert.match(error.message, /channel creation failed/);
  } finally {
    peer.destroy();
  }
});

test('Realtime adapter retries a resolved Presence timeout instead of ending the room immediately', async () => {
  const context = {
    window: {
      supabase: {
        createClient: () => ({
          channel: () => {
            const channel = {
              on: () => channel,
              subscribe: callback => { setTimeout(() => callback('SUBSCRIBED'), 0); return channel; },
              track: () => Promise.resolve('timed out')
            };
            return channel;
          },
          removeChannel: () => Promise.resolve('ok')
        })
      }
    },
    Math, Date, Map, Promise, setTimeout, clearTimeout, setInterval, clearInterval
  };
  context.window.window = context.window;
  vm.runInNewContext(read('geografi/assets/rum-net.js'), context, { filename: 'rum-net.js' });
  const peer = new context.window.RumPeer('plugga-presence-error-room');
  let errorCount = 0;
  try {
    const state = await new Promise((resolve, reject) => {
      peer.on('connection-state', value => {
        if (value.status === 'reconnecting') resolve(value);
      });
      peer.on('error', () => { errorCount++; });
      setTimeout(() => reject(new Error('Presence retry state was not reported')), 500);
    });
    assert.equal(state.status, 'reconnecting');
    assert.match(state.message, /presence status: timed out/);
    assert.equal(errorCount, 0, 'transient Presence failure must not end the room immediately');
  } finally {
    peer.destroy();
  }
});


test('Geography guest question HTML permits only plain span emphasis', () => {
  const app = read('geografi/assets/app.js');
  const helper = app.match(/function safeQuestionMarkup\(value\) \{[\s\S]*?\n  \}/);
  assert.ok(helper, 'safe question renderer exists');
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const context = { escapeHtml };
  vm.runInNewContext(helper[0] + '\nthis.safeQuestionMarkup = safeQuestionMarkup;', context);
  assert.equal(
    context.safeQuestionMarkup('<span>Japan</span><img src=x onerror=alert(1)>'),
    '<span>Japan</span>&lt;img src=x onerror=alert(1)&gt;'
  );
  assert.match(app, /innerHTML=safeQuestionMarkup\(g\.question\)/);
  assert.doesNotMatch(app, /innerHTML=g\.question/);
});

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const transportSource = fs.readFileSync(
  path.join(__dirname, '..', 'geografi/assets/rum-net.js'),
  'utf8'
);
const appSource = fs.readFileSync(
  path.join(__dirname, '..', 'geografi/assets/app.js'),
  'utf8'
);

function fakeTimers() {
  let nextId = 1;
  let now = 0;
  const jobs = new Map();
  return {
    setTimeout(fn, delay = 0) {
      const id = nextId++;
      jobs.set(id, { fn, at: now + Number(delay || 0), interval: 0 });
      return id;
    },
    clearTimeout(id) { jobs.delete(id); },
    setInterval(fn, delay = 0) {
      const id = nextId++;
      const interval = Math.max(1, Number(delay) || 1);
      jobs.set(id, { fn, at: now + interval, interval });
      return id;
    },
    clearInterval(id) { jobs.delete(id); },
    advance(ms) {
      const end = now + ms;
      let guard = 0;
      while (guard++ < 1000) {
        let next = null;
        for (const [id, job] of jobs) {
          if (job.at <= end && (!next || job.at < next.job.at)) next = { id, job };
        }
        if (!next) break;
        now = next.job.at;
        if (next.job.interval) {
          next.job.at += next.job.interval;
        } else {
          jobs.delete(next.id);
        }
        next.job.fn();
      }
      now = end;
    },
    get pending() { return jobs.size; }
  };
}

async function flushPromises() {
  for (let i = 0; i < 8; i++) await Promise.resolve();
}

function makeHarness() {
  const timers = fakeTimers();
  let subscription;
  const channel = {
    on() { return channel; },
    subscribe(callback) { subscription = callback; return channel; },
    track() { return Promise.resolve('ok'); },
    send() { return Promise.resolve('ok'); },
    presenceState() { return {}; }
  };
  const client = {
    channel() { return channel; },
    removeChannel() { return Promise.resolve('ok'); }
  };
  const context = {
    window: {
      supabase: {
        createClient(_url, _key, options) {
          context.clientOptions = options;
          return client;
        }
      }
    },
    Math,
    Date,
    Map,
    Promise,
    Set,
    Error,
    String,
    Number,
    Object,
    Array,
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
    setInterval: timers.setInterval,
    clearInterval: timers.clearInterval
  };
  context.window.window = context.window;
  vm.runInNewContext(transportSource, context, { filename: 'rum-net.js' });
  return { context, timers, get subscription() { return subscription; } };
}

test('Geography Realtime recovers after a transient channel transport error', async () => {
  const harness = makeHarness();
  const peer = new harness.context.window.RumPeer('recovery-test-room');
  let opened = 0;
  let reconnected = 0;
  const errors = [];
  const states = [];
  peer.on('open', () => opened++);
  peer.on('reconnected', () => reconnected++);
  peer.on('error', error => errors.push(error));
  peer.on('connection-state', state => states.push(state.status));

  harness.subscription('SUBSCRIBED');
  await flushPromises();
  assert.equal(opened, 1);

  const transportError = new Error('transport failure');
  harness.subscription('CHANNEL_ERROR', transportError);
  await flushPromises();
  assert.ok(states.includes('reconnecting'));

  harness.subscription('SUBSCRIBED');
  await flushPromises();
  assert.equal(opened, 1, 'host open must not be emitted a second time');
  assert.equal(reconnected, 1);
  assert.deepEqual(errors, []);
  assert.ok(states.includes('connected'));
  assert.equal(harness.timers.pending, 0, 'successful recovery must clear the failure timeout');

  peer.destroy();
});

test('Geography Realtime retains the detailed cause when recovery does not happen', async () => {
  const harness = makeHarness();
  const peer = new harness.context.window.RumPeer('failed-recovery-test-room');
  const errors = [];
  peer.on('error', error => errors.push(error));

  const rootCause = new Error('websocket closed');
  const transportError = new Error('transport failure', { cause: rootCause });
  harness.subscription('CHANNEL_ERROR', transportError);
  await flushPromises();
  assert.equal(errors.length, 0, 'a transient failure must not end the room immediately');

  harness.timers.advance(30000);
  await flushPromises();
  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /30 sekunder/);
  assert.match(errors[0].message, /transport failure/);
  assert.match(errors[0].message, /websocket closed/);

  peer.destroy();
});

test('Geography reconnect flow reuses the existing host player instead of adding a duplicate', () => {
  assert.match(appSource, /const existingPlayer=state\.hostState\.players\.find\(item=>item\.id===peerId\)/);
  assert.match(appSource, /existingPlayer\.connected=true/);
  assert.match(appSource, /conn\.on\('reconnected',\(\)=>\{glog\('GÄST: återansluten/);
  assert.match(appSource, /state\.peer\.on\('connection-state',connectionState/);
});

test('Geography Supabase client is configured with a bounded reconnect backoff', () => {
  const harness = makeHarness();
  const peer = new harness.context.window.RumPeer('reconnect-config-test-room');
  const realtime = harness.context.clientOptions.realtime;
  assert.equal(realtime.heartbeatIntervalMs, 15000);
  assert.equal(realtime.timeout, 20000);
  assert.equal(realtime.reconnectAfterMs(1), 1000);
  assert.equal(realtime.reconnectAfterMs(2), 2000);
  assert.equal(realtime.reconnectAfterMs(3), 5000);
  assert.equal(realtime.reconnectAfterMs(4), 10000);
  peer.destroy();
});

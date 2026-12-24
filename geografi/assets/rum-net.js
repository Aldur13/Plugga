/* Rum över Supabase Realtime med samma gränssnitt som PeerJS, så att olika nätverk fungerar. */
(function () {
  const config = { url: 'https://cicxvhjydsmgnysbkjlu.supabase.co', key: 'sb_publishable_ddSZGY39k1X_Uabm9cIs0Q_m7J90yry' };
  let client = null;
  const newId = () => 'g' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  function emitter(target) {
    const handlers = {};
    target.on = (name, fn) => { (handlers[name] = handlers[name] || []).push(fn); };
    target.emit = (name, value) => (handlers[name] || []).forEach(fn => fn(value));
    return target;
  }
  window.RumPeer = function (id) {
    const isHost = typeof id === 'string';
    const me = isHost ? id : newId();
    const peer = emitter({});
    const conns = new Map();
    let channel = null, timer = null, dead = false, ready = false;
    const report = error => {
      if (dead) return;
      const detail = { type: 'network', message: error && error.message ? error.message : String(error || 'Realtime network error') };
      // Defer delivery so callers can attach their listeners immediately after construction.
      Promise.resolve().then(() => { if (!dead) peer.emit('error', detail); });
    };
    const post = (to, kind, data) => {
      if (!channel || dead) return;
      try {
        const pending = channel.send({ type: 'broadcast', event: 'rum', payload: { from: me, to, kind, data } });
        if (pending && typeof pending.then === 'function') {
          pending.then(status => { if (status !== 'ok' && !dead) report(new Error('Supabase Realtime send status: ' + status)); }).catch(report);
        }
      } catch (error) { report(error); }
    };
    function makeConn(other) {
      const conn = emitter({ peer: other, open: false });
      conn.send = data => post(other, 'data', data);
      conns.set(other, conn);
      return conn;
    }
    function drop(other) {
      const conn = conns.get(other);
      if (!conn) return;
      conns.delete(other); conn.open = false; conn.emit('close');
    }
    function join(room, onReady) {
      if (!window.supabase || typeof window.supabase.createClient !== 'function') {
        setTimeout(() => report(new Error('Supabase JavaScript client is unavailable')));
        return;
      }
      try {
        client = client || window.supabase.createClient(config.url, config.key, { auth: { persistSession: false, autoRefreshToken: false } });
        channel = client.channel(room, { config: { broadcast: { self: false }, presence: { key: me } } });
      } catch (error) { report(error); return; }
      channel.on('broadcast', { event: 'rum' }, ({ payload }) => {
        if (dead || !payload || payload.to !== me) return;
        const { from, kind, data } = payload;
        let conn = conns.get(from);
        if (kind === 'hello' && isHost) {
          if (!conn) { conn = makeConn(from); peer.emit('connection', conn); conn.open = true; conn.emit('open'); }
          post(from, 'welcome');
        } else if (kind === 'welcome' && conn && !conn.open) {
          clearInterval(timer); conn.open = true; conn.emit('open');
        } else if (kind === 'data' && conn) conn.emit('data', data);
      });
      channel.on('presence', { event: 'leave' }, ({ key }) => {
        const state = channel && channel.presenceState();
        if (!state || !state[key]) drop(key);
      });
      channel.subscribe((status, error) => {
        if (dead) return;
        if (status === 'SUBSCRIBED') {
          Promise.resolve().then(() => channel.track({ host: isHost })).then(presenceStatus => {
            if (dead) return;
            if (presenceStatus !== 'ok') {
              report(new Error('Supabase Realtime presence status: ' + presenceStatus));
              return;
            }
            // Supabase may report SUBSCRIBED again after reconnecting. Do not reset app state.
            if (ready) return;
            ready = true;
            onReady();
          }).catch(report);
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          report(error || new Error('Supabase Realtime channel status: ' + status));
        }
      });
    }
    peer.connect = hostId => {
      const conn = makeConn(hostId);
      join(hostId, () => {
        if (conn.open) return;
        clearInterval(timer);
        post(hostId, 'hello');
        timer = setInterval(() => post(hostId, 'hello'), 1500);
      });
      return conn;
    };
    peer.destroy = () => {
      dead = true; clearInterval(timer); conns.clear();
      if (channel) client.removeChannel(channel);
      channel = null;
    };
    if (isHost) join(me, () => peer.emit('open', me));
    else setTimeout(() => { if (!dead) peer.emit('open', me); });
    return peer;
  };
})();

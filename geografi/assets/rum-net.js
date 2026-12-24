/* Supabase Realtime transport with retry-aware channel recovery. */
(function () {
  const config = {
    url: 'https://cicxvhjydsmgnysbkjlu.supabase.co',
    key: 'sb_publishable_ddSZGY39k1X_Uabm9cIs0Q_m7J90yry'
  };
  const RECOVERY_GRACE_MS = 30000;
  let client = null;

  const newId = () => 'g' + Math.random().toString(36).slice(2) + Date.now().toString(36);

  function emitter(target) {
    const handlers = {};
    target.on = (name, fn) => { (handlers[name] = handlers[name] || []).push(fn); return target; };
    target.emit = (name, value) => (handlers[name] || []).slice().forEach(fn => {
      try { fn(value); } catch (error) { setTimeout(() => { throw error; }); }
    });
    return target;
  }

  function describeError(error) {
    if (error == null) return 'Realtime connection error';
    if (typeof error === 'string') return error;
    const parts = [];
    const seen = new Set();
    let current = error;
    while (current && typeof current === 'object' && !seen.has(current) && parts.length < 4) {
      seen.add(current);
      const fields = [];
      ['name', 'code', 'status', 'message', 'reason'].forEach(key => {
        try {
          const value = current[key];
          if (value !== undefined && value !== null && value !== '') {
            fields.push(key === 'message' ? String(value) : key + '=' + String(value));
          }
        } catch (_) {}
      });
      if (!fields.length) {
        try { fields.push(String(current)); } catch (_) { fields.push('Unknown error'); }
      }
      parts.push(fields.join(' '));
      current = current.cause || current.error || null;
    }
    return parts.join(' <- ') || String(error);
  }

  window.RumPeer = function (id) {
    const isHost = typeof id === 'string';
    const me = isHost ? id : newId();
    const peer = emitter({});
    const conns = new Map();
    let channel = null;
    let timer = null;
    let recoveryTimer = null;
    let lastFailure = null;
    let dead = false;
    let ready = false;
    let opened = false;
    let tracking = false;
    let failed = false;
    let remoteHostId = null;

    const emitState = (status, error) => {
      const state = { status };
      if (error) state.message = describeError(error);
      Promise.resolve().then(() => { if (!dead) peer.emit('connection-state', state); });
    };

    const report = error => {
      if (dead || failed) return;
      failed = true;
      if (recoveryTimer !== null) clearTimeout(recoveryTimer);
      recoveryTimer = null;
      const detail = { type: 'network', message: describeError(error) };
      Promise.resolve().then(() => { if (!dead) peer.emit('error', detail); });
    };

    const scheduleRecovery = (status, error) => {
      if (dead || failed) return;
      lastFailure = { status, error };
      emitState('reconnecting', error);
      if (recoveryTimer !== null) return;
      recoveryTimer = setTimeout(() => {
        const latest = lastFailure || { status, error };
        const detail = describeError(latest.error);
        report(new Error(
          'Supabase Realtime kunde inte återansluta inom ' +
          (RECOVERY_GRACE_MS / 1000) + ' sekunder (senaste status: ' +
          latest.status + '). ' + detail
        ));
      }, RECOVERY_GRACE_MS);
    };

    const post = (to, kind, data) => {
      if (!channel || dead || failed) return;
      try {
        const pending = channel.send({
          type: 'broadcast',
          event: 'rum',
          payload: { from: me, to, kind, data }
        });
        if (pending && typeof pending.then === 'function') {
          pending.then(status => {
            if (status !== 'ok' && !dead) {
              scheduleRecovery('SEND_' + String(status).toUpperCase(), new Error('Supabase Realtime send status: ' + status));
            }
          }).catch(error => scheduleRecovery('SEND_ERROR', error));
        }
      } catch (error) {
        scheduleRecovery('SEND_ERROR', error);
      }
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
      conns.delete(other);
      conn.open = false;
      conn.emit('close');
    }

    function markSubscribed() {
      if (tracking || dead || failed) return;
      tracking = true;
      Promise.resolve()
        .then(() => channel.track({ host: isHost }))
        .then(presenceStatus => {
          tracking = false;
          if (dead || failed) return;
          if (presenceStatus !== 'ok') {
            scheduleRecovery('PRESENCE_' + String(presenceStatus).toUpperCase(),
              new Error('Supabase Realtime presence status: ' + presenceStatus));
            return;
          }

          const recovered = ready && recoveryTimer !== null;
          if (recoveryTimer !== null) clearTimeout(recoveryTimer);
          recoveryTimer = null;
          lastFailure = null;
          ready = true;
          emitState('connected');

          if (!opened) {
            opened = true;
            onReady();
          } else if (recovered) {
            peer.emit('reconnected');
            if (!isHost && remoteHostId) {
              post(remoteHostId, 'hello');
              clearInterval(timer);
              timer = setInterval(() => post(remoteHostId, 'hello'), 1500);
            }
          }
        })
        .catch(error => {
          tracking = false;
          scheduleRecovery('PRESENCE_ERROR', error);
        });
    }

    function join(room, callback) {
      if (typeof callback === 'function') onReady = callback;
      if (!window.supabase || typeof window.supabase.createClient !== 'function') {
        setTimeout(() => report(new Error('Supabase JavaScript client is unavailable')));
        return;
      }

      try {
        client = client || window.supabase.createClient(config.url, config.key, {
          auth: { persistSession: false, autoRefreshToken: false },
          realtime: {
            params: { eventsPerSecond: 20 },
            heartbeatIntervalMs: 15000,
            timeout: 20000,
            reconnectAfterMs: attempt => [1000, 2000, 5000, 10000][Math.min(Math.max(0, attempt - 1), 3)],
            logger: (kind, message, data) => {
              if (kind !== 'transport' && kind !== 'error') return;
              const extra = data ? ' ' + describeError(data) : '';
              if (typeof window.glog === 'function') window.glog('Realtime[' + kind + '] ' + String(message || '') + extra);
            }
          }
        });
        channel = client.channel(room, {
          config: { broadcast: { self: false }, presence: { key: me } }
        });
      } catch (error) {
        report(error);
        return;
      }

      channel.on('broadcast', { event: 'rum' }, ({ payload }) => {
        if (dead || !payload || payload.to !== me) return;
        const { from, kind, data } = payload;
        let conn = conns.get(from);
        if (kind === 'hello' && isHost) {
          if (!conn) {
            conn = makeConn(from);
            peer.emit('connection', conn);
            conn.open = true;
            conn.emit('open');
          }
          post(from, 'welcome');
        } else if (kind === 'welcome' && conn) {
          const wasOpen = conn.open;
          clearInterval(timer);
          conn.open = true;
          conn.emit(wasOpen ? 'reconnected' : 'open');
        } else if (kind === 'data' && conn) {
          conn.emit('data', data);
        }
      });

      channel.on('presence', { event: 'leave' }, ({ key }) => {
        const state = channel && channel.presenceState();
        if (!state || !state[key]) drop(key);
      });

      channel.subscribe((status, error) => {
        if (dead || failed) return;
        if (status === 'SUBSCRIBED') {
          markSubscribed();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          // The Supabase client reconnects and rejoins channels itself. Do not destroy
          // the room on the first transient transport error; wait for SUBSCRIBED again.
          scheduleRecovery(status, error || new Error('Supabase Realtime channel status: ' + status));
        }
      });
    }

    let onReady = () => {};
    peer.connect = hostId => {
      remoteHostId = hostId;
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
      dead = true;
      clearInterval(timer);
      if (recoveryTimer !== null) clearTimeout(recoveryTimer);
      conns.clear();
      if (channel && client) {
        try { client.removeChannel(channel); } catch (_) {}
      }
      channel = null;
    };

    if (isHost) {
      onReady = () => peer.emit('open', me);
      join(me, onReady);
    } else {
      setTimeout(() => { if (!dead) peer.emit('open', me); });
    }
    return peer;
  };
})();
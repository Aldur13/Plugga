/* Felsökningslogg för Geografi (knappen "🐞 Logg" nere till vänster). Samma idé som i Tävla. */
(function () {
  'use strict';
  var LOG = [], T0 = Date.now();
  if (window.self !== window.top) document.documentElement.classList.add('embedded');
  function glog(m) {
    try {
      var t = ((Date.now() - T0) / 1000).toFixed(1); while (t.length < 6) t = ' ' + t;
      LOG.push(t + 's  ' + String(m).slice(0, 400)); if (LOG.length > 800) LOG.shift();
      var el = document.getElementById('geoLoggText');
      if (el) { el.textContent = LOG.join('\n'); el.scrollTop = el.scrollHeight; }
    } catch (e) {}
  }
  function miljo() {
    return ['Webbläsare: ' + navigator.userAgent, 'Online: ' + navigator.onLine, 'Sida: ' + location.href,
      'I ram (iframe): ' + (window.self !== window.top), 'WebRTC: ' + (typeof RTCPeerConnection !== 'undefined'),
      'PeerJS laddat: ' + (typeof Peer !== 'undefined') + ' (används inte av Geografi)',
      'Supabase JS laddat: ' + (typeof window.supabase !== 'undefined' && typeof window.supabase.createClient === 'function'),
      'WebSocket laddat: ' + (typeof WebSocket !== 'undefined'), 'Leaflet laddat: ' + (typeof L !== 'undefined'),
      'TopoJSON laddat: ' + (typeof topojson !== 'undefined'),
      'Anslutningstyp: ' + ((navigator.connection && navigator.connection.effectiveType) || 'okänd'),
      'Tid: ' + new Date().toString()].join('\n');
  }
  function peerText(a) {
    var t = a.map(function (x) { try { return typeof x === 'string' ? x : (x && x.message) || JSON.stringify(x); } catch (e) { return String(x); } }).join(' ');
    if (/dc onmessage|Listening for|Creating RTCPeerConnection|handleCandidate:|Added ICE candidate/.test(t)) return null;
    var m = /typ (host|srflx|prflx|relay)/.exec(t), p = / (udp|tcp) /i.exec(t);
    if (m && /candidate/i.test(t)) return 'ICE-kandidat: ' + m[1] + (p ? ' ' + p[1].toLowerCase() : '') + (/Received ICE candidates/.test(t) ? ' (min, skickas)' : ' (mottagen)');
    if (/sdp/i.test(t) && t.length > 160) return t.slice(0, 90) + ' …[SDP förkortad]';
    return t;
  }
  /* Samma ICE-inställningar som Tävla: STUN + TURN (reläserver när direktkoppling inte går). */
  window.geoPeerOptions = function () {
    return {
      debug: 3,
      logFunction: function (lvl) { var a = Array.prototype.slice.call(arguments, 1); var t = peerText(a); if (t) glog('PeerJS[' + lvl + '] ' + t); },
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' },
          { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }
        ],
        sdpSemantics: 'unified-plan'
      }
    };
  };
  window.glog = glog;
  function visa() {
    var o = document.getElementById('geoLoggRuta');
    if (!o) {
      o = document.createElement('div'); o.id = 'geoLoggRuta';
      o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:12px';
      o.innerHTML = '<div style="background:#fff;color:#222;border-radius:12px;max-width:760px;width:100%;max-height:92vh;display:flex;flex-direction:column;padding:12px;gap:8px;font:13px system-ui"><b>Geografi – detaljerad logg</b><pre id="geoLoggText" style="flex:1;overflow:auto;margin:0;font-size:11px;line-height:1.35;background:#f1f4fa;padding:8px;border-radius:8px;white-space:pre-wrap;word-break:break-all;min-height:200px"></pre><div style="display:flex;gap:8px;flex-wrap:wrap"><button id="geoKop" style="padding:8px 14px">Kopiera</button><button id="geoRensa" style="padding:8px 14px">Rensa</button><button id="geoStang" style="padding:8px 14px">Stäng</button></div></div>';
      document.body.appendChild(o);
      document.getElementById('geoStang').onclick = function () { o.style.display = 'none'; };
      document.getElementById('geoRensa').onclick = function () { LOG.length = 0; glog('Loggen rensades'); };
      document.getElementById('geoKop').onclick = function () {
        var b = document.getElementById('geoKop'), txt = miljo() + '\n\n' + LOG.join('\n');
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { b.textContent = 'Kopierad!'; }, function () {
          var r = document.createRange(); r.selectNodeContents(document.getElementById('geoLoggText')); var s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = 'Markerad – kopiera manuellt';
        });
        setTimeout(function () { b.textContent = 'Kopiera'; }, 2500);
      };
    }
    o.style.display = 'flex'; document.getElementById('geoLoggText').textContent = miljo() + '\n' + new Array(41).join('-') + '\n' + LOG.join('\n');
  }
  function knapp() {
    var b = document.createElement('button'); b.textContent = '🐞 Logg'; b.onclick = visa;
    b.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99998;padding:6px 10px;border-radius:18px;border:1px solid #999;background:#fff;font-size:12px;opacity:.85;cursor:pointer';
    document.body.appendChild(b);
  }
  window.addEventListener('error', function (e) { glog('JS-FEL: ' + e.message + ' (' + String(e.filename || '').split('/').pop() + ':' + e.lineno + ')'); });
  window.addEventListener('unhandledrejection', function (e) { glog('OHANTERAT LÖFTE: ' + ((e.reason && e.reason.message) || e.reason)); });
  window.addEventListener('online', function () { glog('Nätverk: online'); });
  window.addEventListener('offline', function () { glog('Nätverk: OFFLINE'); });
  if (document.body) knapp(); else document.addEventListener('DOMContentLoaded', knapp);
  glog('Loggen startad' + (window.self !== window.top ? ' (inbäddad i Plugga)' : ''));
})();

/* ZakaBridge v1 — the mahjong page's half of the Zaka stake protocol.
 *
 * Paste this file into the mahjong page AS IT IS (do not rewrite the crypto; the Zaka app checks the bytes).
 * It has no dependencies and works in a browser and in Node (module.exports at the bottom).
 *
 * What the mahjong page does with it (the whole story is in claude_prompt_mahjong_zaka.md):
 *   1. On load:   const tk = ZakaBridge.readTicket(location.search);        // null when the page was not opened by the Zaka app
 *                 tk.ok === true  -> tk.ticket = { v, typ:'start', id, iat, exp, name, stake, fee, pts, tier, ret, lang }
 *                 Give the player tk.ticket.pts points (25000) and show the stake. A ticket that is not ok (bad / expired) -> play as a normal game, no Zaka.
 *   2. When the game ends (or the player presses "leave" in the middle):
 *                 const res = ZakaBridge.finish(tk.ticket, { final: 31200, st: 'end', seats: ['me','n','a','p'], hands: 8 });
 *                 res.token  = the result code  (always show it, with a Copy button)
 *                 res.url    = the address that takes the player back to the Zaka app (null when there is none)  -> "Back to Zaka" button
 *   3. The result is also kept in localStorage; ZakaBridge.unsent() returns it again after a reload, until ZakaBridge.sent() is called.
 *
 * Do not call finish() twice for one ticket with different points: the Zaka app pays the first result it accepts and refuses the rest.
 */
(function (root) {
  'use strict';

  var KEY = '82749c16b6489cb211c1d685350fbc156369c7e286c35a5580dc75cb1338554d';   // shared with the Zaka app (it is in two public pages: a fence, not a lock)

  var SK = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];

  function sha256(m) {
    var l = m.length, nb = ((l + 9 + 63) >> 6) << 6, b = new Uint8Array(nb); b.set(m); b[l] = 0x80;
    var dv = new DataView(b.buffer); dv.setUint32(nb - 4, (l * 8) >>> 0); dv.setUint32(nb - 8, Math.floor(l / 0x20000000));
    var h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19], w = new Uint32Array(64);
    for (var o = 0; o < nb; o += 64) {
      var i;
      for (i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
      for (i = 16; i < 64; i++) {
        var a0 = w[i - 15], c0 = w[i - 2];
        w[i] = (w[i - 16] + (((a0 >>> 7) | (a0 << 25)) ^ ((a0 >>> 18) | (a0 << 14)) ^ (a0 >>> 3)) + w[i - 7] + (((c0 >>> 17) | (c0 << 15)) ^ ((c0 >>> 19) | (c0 << 13)) ^ (c0 >>> 10))) | 0;
      }
      var a = h[0], bb = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (i = 0; i < 64; i++) {
        var t1 = (hh + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + SK[i] + w[i]) | 0;
        var t2 = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      h = [(h[0] + a) | 0, (h[1] + bb) | 0, (h[2] + c) | 0, (h[3] + d) | 0, (h[4] + e) | 0, (h[5] + f) | 0, (h[6] + g) | 0, (h[7] + hh) | 0];
    }
    var out = new Uint8Array(32), ov = new DataView(out.buffer);
    for (var k = 0; k < 8; k++) ov.setUint32(k * 4, h[k] >>> 0);
    return out;
  }

  function hmac(key, msg) {
    var k = key.length > 64 ? sha256(key) : key, kp = new Uint8Array(64); kp.set(k);
    var ip = new Uint8Array(64 + msg.length), op = new Uint8Array(96);
    for (var i = 0; i < 64; i++) { ip[i] = kp[i] ^ 0x36; op[i] = kp[i] ^ 0x5c; }
    ip.set(msg, 64); op.set(sha256(ip), 64);
    return sha256(op);
  }

  function u8(s) { return new TextEncoder().encode(s); }
  function b64(u) { var s = ''; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64(s) { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function unhex(h) { var o = new Uint8Array(h.length / 2); for (var i = 0; i < o.length; i++) o[i] = parseInt(h.substr(i * 2, 2), 16); return o; }

  function keyOf(kind) { return hmac(unhex(KEY), u8('zmj1/' + kind)); }       // kind: 'ticket' | 'result'
  function sign(kind, obj) { var p = b64(u8(JSON.stringify(obj))); return p + '.' + b64(hmac(keyOf(kind), u8(p))); }
  function open(kind, token) {
    var parts = String(token || '').split('.');
    if (parts.length !== 2 || !/^[A-Za-z0-9_-]{8,4000}$/.test(parts[0]) || !/^[A-Za-z0-9_-]{43}$/.test(parts[1])) return { ok: false, why: 'format' };
    var want = b64(hmac(keyOf(kind), u8(parts[0]))), d = 0;
    for (var k = 0; k < want.length; k++) d |= want.charCodeAt(k) ^ parts[1].charCodeAt(k);
    if (d !== 0) return { ok: false, why: 'sig' };
    try { return { ok: true, obj: JSON.parse(new TextDecoder().decode(unb64(parts[0]))) }; } catch (e) { return { ok: false, why: 'format' }; }
  }

  var STORE = 'zakaBridge.unsent';
  function ls(f) { try { return f(root.localStorage); } catch (e) { return null; } }

  /* the ticket in the address (?zk=<token>); the search string, a whole address or just the token are all accepted */
  function readTicket(text) {
    var s = String(text || ''), m = /[?&#]zk=([A-Za-z0-9_.-]+)/.exec(s), tok = m ? m[1] : (/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(s) ? s : '');
    if (!tok) return null;
    var o = open('ticket', tok); if (!o.ok) return { ok: false, why: o.why };
    var t = o.obj;
    if (!t || t.v !== 1 || t.typ !== 'start' || typeof t.id !== 'string' || !(t.stake > 0) || !(t.pts > 0)) return { ok: false, why: 'format' };
    if (Date.now() > t.exp) return { ok: false, why: 'expired' };
    return { ok: true, ticket: t };
  }

  /* seats: 3 or 4 entries, exactly one 'me'; the others 'h' (a human), 'n' / 'a' / 'p' (a CPU: normal / advanced / premier) */
  function finish(ticket, r) {
    var res = { v: 1, typ: 'result', id: ticket.id, iat: ticket.iat, ts: Date.now(), start: ticket.pts, final: Math.round(r.final), st: r.st === 'quit' ? 'quit' : 'end', seats: r.seats, hands: r.hands | 0 };
    var token = sign('result', res), url = ticket.ret ? ticket.ret + (ticket.ret.indexOf('#') >= 0 ? '&' : '#') + 'zkr=' + token : null;
    ls(function (s) { s.setItem(STORE, JSON.stringify({ id: ticket.id, token: token, url: url, exp: ticket.exp })); });
    return { token: token, url: url, result: res };
  }

  function unsent() {
    var r = ls(function (s) { return s.getItem(STORE); }); if (!r) return null;
    try { var o = JSON.parse(r); return o && Date.now() <= o.exp ? { token: o.token, id: o.id, url: o.url || null } : null; } catch (e) { return null; }
  }

  function sent() { ls(function (s) { s.removeItem(STORE); }); }

  var api = { readTicket: readTicket, finish: finish, unsent: unsent, sent: sent, _: { sha256: sha256, hmac: hmac, sign: sign, open: open, u8: u8, b64: b64 } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ZakaBridge = api;
})(typeof window !== 'undefined' ? window : globalThis);

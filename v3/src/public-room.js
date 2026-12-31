/* ---------- public room: no accounts, anyone holding the link ----------
   The link's #code is the room. Pages find each other through public MQTT relays, then talk
   directly over WebRTC; whoever cannot get a direct line keeps playing through the relay.
   Everything on a relay is encrypted with a key made from the code, and the topic is a hash of it.
   Offers the same calls as the claude.ai room, so the game itself does not know the difference. */
const BROKERS = self.__brokers || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const roomCode = () => {
  let c = location.hash.slice(1); if (!/^[a-z0-9]{6,24}$/.test(c)) { c = [...crypto.getRandomValues(new Uint8Array(10))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join(''); history.replaceState(null, '', '#' + c); } return c;
};
async function openPublicRoom() {
  const code = roomCode(), id = 'p' + [...crypto.getRandomValues(new Uint8Array(6))].map(b => b.toString(16).padStart(2, '0')).join(''), enc = new TextEncoder(), dec = new TextDecoder();
  addEventListener('hashchange', () => location.reload());
  const raw = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('office-war-3:' + code))), key = await crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', enc.encode('key:' + code)), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const topic = 'officefight/3/' + [...raw.slice(0, 12)].map(b => b.toString(16).padStart(2, '0')).join('');
  const peers = new Map(), clients = []; let mine = {}, n = 0, peersCb = () => { }, connCb = () => { }, relayAt = 0, live = false, dirty = false;
  const list = () => [{ peer: id, sameTab: true, isMe: true, kind: 'viewer', presence: mine }, ...[...peers].map(([k, p]) => ({ peer: k, sameTab: false, isMe: false, kind: 'viewer', presence: p.state || {} }))];
  const changed = () => { if (dirty) return; dirty = true; setTimeout(() => { dirty = false; peersCb({ peers: list() }); }, 0); };
  const seal = async o => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(o)))), b = new Uint8Array(12 + c.length); b.set(iv); b.set(c, 12); return b; };
  const relay = async o => { if (!clients.some(c => c.connected)) return; const b = await seal(o); for (const c of clients) if (c.connected) c.publish(topic, b, { qos: 0 }); };
  const peer = k => { let p = peers.get(k); if (!p && peers.size < 11) { p = { n: 0, at: Date.now(), tries: 0, dc: null, pc: null }; peers.set(k, p); shout(true); if (id < k) dial(k, p); } return p; };
  const gone = k => { const p = peers.get(k); if (!p) return; p.pc?.close(); peers.delete(k); changed(); };
  function take(m) {
    if (!m || typeof m != 'object' || typeof m.id != 'string' || !/^p[0-9a-f]{12}$/.test(m.id) || m.id === id) return;
    if (m.k == 'b') return gone(m.id);
    if (m.k == 's') { const p = peer(m.id); if (!p || !(m.n > p.n) || !m.p || typeof m.p != 'object') return; p.n = m.n; p.at = Date.now(); p.state = m.p; changed(); }
    else if (m.to === id && typeof m.sdp == 'string') signal(m);
  }
  // direct lines
  const wire = (p, dc) => { p.dc = dc; dc.onmessage = e => { if (typeof e.data == 'string' && e.data.length < 8000) { try { take(JSON.parse(e.data)); } catch { } } }; };
  const newPc = (k, p) => { p.pc?.close(); p.dc = null; const pc = p.pc = new RTCPeerConnection({ iceServers: ICE }); pc.onconnectionstatechange = () => { if (p.pc === pc && pc.connectionState == 'failed') { p.dc = null; if (id < k) setTimeout(() => { if (p.pc === pc && peers.has(k)) dial(k, p); }, 3000); } }; return pc; };
  const gathered = pc => new Promise(r => { if (pc.iceGatheringState == 'complete') return r(); const t = setTimeout(r, 2000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState == 'complete') { clearTimeout(t); r(); } }); });
  async function dial(k, p) {
    if (!self.RTCPeerConnection || p.tries++ > 3) return; try { const pc = newPc(k, p); wire(p, pc.createDataChannel('g', { ordered: false, maxRetransmits: 0 })); await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); if (p.pc !== pc) return; p.sid = Math.random().toString(36).slice(2); relay({ k: 'o', id, to: k, sid: p.sid, sdp: pc.localDescription.sdp }); setTimeout(() => { if (p.pc === pc && peers.has(k) && p.dc?.readyState != 'open') dial(k, p); }, 12000); } catch (e) { console.warn('direct line', e.message); }
  }
  async function signal(m) {
    const p = peer(m.id); if (!p) return; try {
      if (m.k == 'o' && m.sid !== p.sid) { p.sid = m.sid; const pc = newPc(m.id, p); pc.ondatachannel = e => wire(p, e.channel); await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp }); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc); if (p.pc === pc) relay({ k: 'a', id, to: m.id, sid: m.sid, sdp: pc.localDescription.sdp }); }
      else if (m.k == 'a' && m.sid === p.sid && p.pc?.signalingState == 'have-local-offer') await p.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp });
    } catch (e) { console.warn('direct line', e.message); }
  }
  function shout(force) { // latest state to everybody, by the best road each has
    const o = { k: 's', id, n: n = Math.max(n + 1, Date.now()), p: mine }, s = JSON.stringify(o), now = Date.now(); let need = false;
    for (const p of peers.values()) { if (p.dc?.readyState == 'open') { if (p.dc.bufferedAmount < 16000) p.dc.send(s); } else need = true; }
    if (force || now - relayAt > (need ? 110 : 1500)) { relayAt = now; relay(o); }
  }
  const state = () => { const c = clients.some(x => x.connected) || [...peers.values()].some(p => p.dc?.readyState == 'open'); if (c !== live) { live = c; connCb(c); } };
  for (const url of BROKERS) {
    const c = mqtt.connect(url, { clientId: 'of' + Math.random().toString(16).slice(2, 14), clean: true, keepalive: 30, reconnectPeriod: 3000, connectTimeout: 8000 }); clients.push(c);
    c.on('connect', () => { c.subscribe(topic, { qos: 0 }, () => shout(true)); state(); }); c.on('close', state); c.on('error', () => { });
    c.on('message', async (_t, b) => { if (b.length < 40 || b.length > 24000) return; try { const u = Uint8Array.from(b); take(JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, key, u.slice(12))))); } catch { } });
  }
  setInterval(() => { const t = Date.now(); for (const [k, p] of peers) if (t - p.at > 7000) gone(k); if (t - relayAt > 1400) shout(true); }, 700);
  addEventListener('pagehide', () => { const s = JSON.stringify({ k: 'b', id }); for (const p of peers.values()) if (p.dc?.readyState == 'open') p.dc.send(s); });
  self.__room = { peers, clients };
  return { peers: list, onPeers(f) { peersCb = f; changed(); }, onConnection(f) { connCb = f; f(live); }, async presence(patch) { mine = { ...mine }; for (const k in patch) patch[k] == null ? delete mine[k] : mine[k] = patch[k]; shout(false); } };
}

// Vercel serverless function: menjalankan bot mineflayer selama request streaming terbuka.
// GET  /api/bot?...&sid=ID  -> stream bot (SSE), maks ~285 detik lalu UI auto-reconnect
// POST /api/bot {sid,message} -> kirim chat lewat bot yang sedang berjalan (best-effort, harus 1 instance)
const dns = require('dns').promises;
const net = require('net');
const mineflayer = require('mineflayer');

const MAX_MS = 285000;
const AFK_MS = 15000;
const sessions = new Map();

function isPrivate(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  const v = ip.toLowerCase();
  return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80') || v.startsWith('::ffff:');
}

module.exports = async (req, res) => {
  const needKey = process.env.ACCESS_KEY;
  if (needKey && req.headers['x-access-key'] !== needKey) {
    return res.status(401).json({ error: 'Access key salah / belum diisi' });
  }

  // ---- kirim chat ----
  if (req.method === 'POST') {
    const { sid, message } = req.body || {};
    const text = String(message || '').trim().slice(0, 256);
    if (!text) return res.status(400).json({ error: 'Pesan kosong' });
    const s = sessions.get(sid);
    if (!s) return res.status(404).json({ error: 'Sesi bot tidak ditemukan di instance ini' });
    try {
      s.bot.chat(text);
      s.send('chat', '> ' + text);
      return res.status(200).json({ ok: true });
    } catch (e) {
      return res.status(500).json({ error: e.message });
    }
  }

  // ---- jalankan bot ----
  const q = new URL(req.url, 'http://localhost').searchParams;
  const host = (q.get('host') || '').trim();
  const port = parseInt(q.get('port') || '25565', 10);
  const username = (q.get('name') || 'Astra').trim();
  const version = (q.get('version') || '1.21.11').trim();
  const sid = /^[a-zA-Z0-9]{8,40}$/.test(q.get('sid') || '') ? q.get('sid') : '';

  if (!/^[a-zA-Z0-9.-]{1,253}$/.test(host)) return res.status(400).json({ error: 'IP/host tidak valid' });
  if (!(port >= 1 && port <= 65535)) return res.status(400).json({ error: 'Port tidak valid' });
  if (!/^[A-Za-z0-9_]{3,16}$/.test(username)) return res.status(400).json({ error: 'Nama bot harus 3-16 karakter (huruf/angka/_)' });
  if (!/^\d+\.\d+(\.\d+)?$/.test(version)) return res.status(400).json({ error: 'Versi tidak valid' });

  try {
    const addrs = await dns.lookup(host, { all: true });
    if (!addrs.length || addrs.some((a) => isPrivate(a.address))) {
      return res.status(400).json({ error: 'Alamat privat/lokal tidak diizinkan' });
    }
  } catch {
    return res.status(400).json({ error: 'Host tidak ditemukan' });
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  const send = (type, msg) => {
    if (!res.writableEnded) res.write('data: ' + JSON.stringify({ type, msg }) + '\n\n');
  };

  let done = false;
  let bot;
  const timers = [];
  const finish = (reason) => {
    if (done) return;
    done = true;
    timers.forEach((t) => { clearTimeout(t); clearInterval(t); });
    if (sid) sessions.delete(sid);
    try { bot && bot.quit(); } catch {}
    try { bot && bot.end(); } catch {}
    send('end', reason);
    res.end();
  };

  res.on('close', () => finish('client'));
  timers.push(setTimeout(() => finish('limit'), MAX_MS));

  send('info', `Menghubungkan ${username} ke ${host}:${port} (v${version})...`);
  try {
    bot = mineflayer.createBot({
      host, port, username, version,
      auth: 'offline',
      hideErrors: true,
      checkTimeoutInterval: 30000,
    });
  } catch (e) {
    send('error', e.message);
    return finish('error');
  }
  if (sid) sessions.set(sid, { bot, send });

  bot.once('login', () => send('info', 'Login berhasil'));
  bot.once('spawn', () => {
    const p = bot.entity.position;
    send('spawn', `${bot.username} spawn di ${p.x.toFixed(0)}, ${p.y.toFixed(0)}, ${p.z.toFixed(0)}`);
  });
  bot.on('resourcePack', () => { try { bot.acceptResourcePack(); } catch {} });
  bot.on('messagestr', (m) => { if (m && m.trim()) send('chat', m); });
  bot.on('death', () => send('info', 'Bot mati, respawn...'));
  bot.on('kicked', (r) => send('kicked', typeof r === 'string' ? r : JSON.stringify(r)));
  bot.on('error', (e) => send('error', e.message));
  bot.on('end', (r) => finish('disconnected: ' + (r || 'unknown')));

  // heartbeat + status
  timers.push(setInterval(() => {
    if (bot && bot.entity) {
      send('status', `players: ${Object.keys(bot.players).length} | hp: ${Math.round(bot.health)} | food: ${bot.food}`);
    } else {
      res.write(': ping\n\n');
    }
  }, 20000));

  // anti-AFK: lompat sekali tiap 15 detik
  timers.push(setInterval(() => {
    try {
      if (!bot.entity) return;
      bot.setControlState('jump', true);
      setTimeout(() => { try { bot.setControlState('jump', false); } catch {} }, 250);
    } catch {}
  }, AFK_MS));
};

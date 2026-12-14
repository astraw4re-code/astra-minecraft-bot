// Versi standalone 24/7 (jalankan di VPS/Railway/Render/PC): node bot.js
// Konfigurasi via env: MC_HOST, MC_PORT, MC_NAME, MC_VERSION
// Chat: ketik di terminal lalu Enter (awali dengan / untuk command).
const mineflayer = require('mineflayer');
const readline = require('readline');

const cfg = {
  host: process.env.MC_HOST || '15.235.145.217',
  port: parseInt(process.env.MC_PORT || '10146', 10),
  username: process.env.MC_NAME || 'Astra',
  version: process.env.MC_VERSION || '1.21.11',
};

let current = null;

function start() {
  console.log(`[Astra] connecting ${cfg.username} -> ${cfg.host}:${cfg.port} (v${cfg.version})`);
  const bot = mineflayer.createBot({ ...cfg, auth: 'offline', hideErrors: true, checkTimeoutInterval: 30000 });
  current = bot;

  bot.once('spawn', () => console.log('[Astra] spawned'));
  bot.on('resourcePack', () => { try { bot.acceptResourcePack(); } catch {} });
  bot.on('messagestr', (m) => m && m.trim() && console.log('[chat]', m));
  bot.on('kicked', (r) => console.log('[kicked]', typeof r === 'string' ? r : JSON.stringify(r)));
  bot.on('error', (e) => console.log('[error]', e.message));

  // anti-AFK: lompat sekali tiap 15 detik
  const afk = setInterval(() => {
    try {
      if (!bot.entity) return;
      bot.setControlState('jump', true);
      setTimeout(() => { try { bot.setControlState('jump', false); } catch {} }, 250);
    } catch {}
  }, 15000);

  bot.on('end', (r) => {
    clearInterval(afk);
    console.log('[end]', r, '- reconnect in 10s');
    setTimeout(start, 10000);
  });
}

readline.createInterface({ input: process.stdin }).on('line', (line) => {
  const t = line.trim();
  if (t && current && current.entity) current.chat(t.slice(0, 256));
});

start();

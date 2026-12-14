// Versi standalone 24/7 (jalankan di VPS/Railway/Render/PC): node bot.js
// Konfigurasi via env: MC_HOST, MC_PORT, MC_NAME, MC_VERSION
const mineflayer = require('mineflayer');

const cfg = {
  host: process.env.MC_HOST || '15.235.145.217',
  port: parseInt(process.env.MC_PORT || '10146', 10),
  username: process.env.MC_NAME || 'Astra',
  version: process.env.MC_VERSION || '1.21.11',
};

function start() {
  console.log(`[Astra] connecting ${cfg.username} -> ${cfg.host}:${cfg.port} (v${cfg.version})`);
  const bot = mineflayer.createBot({ ...cfg, auth: 'offline', hideErrors: true, checkTimeoutInterval: 30000 });

  bot.once('spawn', () => console.log('[Astra] spawned'));
  bot.on('resourcePack', () => { try { bot.acceptResourcePack(); } catch {} });
  bot.on('messagestr', (m) => m && m.trim() && console.log('[chat]', m));
  bot.on('kicked', (r) => console.log('[kicked]', typeof r === 'string' ? r : JSON.stringify(r)));
  bot.on('error', (e) => console.log('[error]', e.message));
  bot.on('end', (r) => {
    console.log('[end]', r, '- reconnect in 10s');
    setTimeout(start, 10000);
  });

  setInterval(() => {
    try {
      if (!bot.entity) return;
      bot.look(Math.random() * Math.PI * 2, 0, false);
      bot.setControlState('jump', true);
      setTimeout(() => bot.setControlState('jump', false), 300);
    } catch {}
  }, 30000);
}

start();

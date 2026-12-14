# Astra Minecraft Bot

Bot Minecraft Java (mineflayer) **Astra**, versi **1.21.11**, default server `15.235.145.217:10146`, dengan web panel untuk mengubah nama, IP, port, dan versi.

## Cara kerja
- `public/index.html` - panel web (nama, IP, port, versi, Connect/Disconnect, log live)
- `api/bot.js` - Vercel Function; bot online selama stream dari tab browser terbuka (maks ~285 dtk, panel auto-reconnect)
- `bot.js` - versi standalone 24/7 untuk VPS/Railway/Render

## Jalankan 24/7 (tanpa browser)
```bash
npm install
MC_HOST=15.235.145.217 MC_PORT=10146 MC_NAME=Astra MC_VERSION=1.21.11 node bot.js
```

## Opsional
Set env `ACCESS_KEY` di Vercel agar hanya yang tahu key bisa menjalankan bot dari panel.

## Catatan
- Mode login `offline` (server cracked / online-mode=false).
- Vercel adalah serverless, jadi tidak bisa menjalankan proses permanen; gunakan `bot.js` untuk 24/7.

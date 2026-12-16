import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { buildStamp } from './buildstamp';

export default defineConfig(({ command }) => ({
  plugins: [react(), buildStamp()],
  // ── Waar de app komt te staan ─────────────────────────────────
  //
  // Op GitHub Pages staat hij in een submap (/griette-coach/), op
  // Cloudflare Pages of Netlify in de wortel. Dat verschil zat hier hard
  // ingebakken, en dan breken bij een verhuizing alle paden stil: de
  // bundel laadt niet, en wat je ziet is een wit scherm zonder foutmelding.
  //
  // Nu stelt de omgeving het in. Zonder iets ingesteld blijft het
  // GitHub Pages, zodat de huidige site niet verandert zolang die er is.
  //
  //   APP_BASE=/            Cloudflare Pages of Netlify
  //   APP_BASE=/iets/       een submap
  base: command === 'build' ? (process.env.APP_BASE || '/griette-coach/') : '/',
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
}));

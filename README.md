# griette-coach

Persoonlijke gezondheids- en hardloopcoach voor één gebruiker. Nederlands,
mobile first, draait als PWA in de browser.

De app bewaart alles in `localStorage` op het toestel en spiegelt dat naar
Supabase. Er is geen server nodig om hem te gebruiken: de gebouwde map is een
statische site.

## Aan de slag

```bash
cd frontend
npm install
npm run dev        # ontwikkelserver
npm test           # de hele testsuite
npx vite build     # bouwt naar frontend/dist
```

De live versie staat op de branch `gh-pages`.

## Verder lezen

- **`CLAUDE.md`** — hoe het in elkaar zit, welke regels niet onderhandelbaar
  zijn en waarom. Begin hier.
- **`STATUS.md`** — wat er nu ligt en wat openstaat.
- **`VERHUIZEN.md`** — de verhuizing naar Cloudflare Pages en het privé maken
  van deze repository.

## Gezondheidsgegevens

Die horen hier niet in en staan hier ook niet in: ze leven op het toestel en
in Supabase. `/export/` staat in `.gitignore`. Zie `CLAUDE.md`.

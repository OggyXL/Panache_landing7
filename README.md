# WearWise

A digital wardrobe that helps people get more outfits from the clothes they already own.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
```

Nothing else is needed. Without a `DATABASE_URL`, data goes to an embedded Postgres in `.data/`. Sign up, then choose **Try a sample wardrobe** to look around with 24 pieces.

| Command | What it does |
|---|---|
| `npm run build`, `npm start` | Production build and server |
| `npm test` | Unit and database tests |
| `npm run test:e2e` | Browser and accessibility tests, desktop and phone. Run `npm run build` first |
| `npm run typecheck`, `npm run lint` | Static checks |

The embedded database allows one process at a time, so don't run `dev` and `start` together on the same `.data` folder.

## What it does

| Page | Contents |
|---|---|
| Today | Three outfits for the weather and occasion, with swap, wear, save and plan. Clothes unworn for a month |
| Wardrobe | Photo upload in batches, background removal, colour detection, categories, own labels, search, laundry, archive |
| Outfits | Saved outfits, a builder, and new combinations that were never worn or saved |
| Calendar | Planned and worn outfits, one-tap week planning, logging past days |
| Trips | An outfit per day from few pieces, forecast, packing list |
| Insights | Share of the wardrobe in use, most worn, cost per wear, neglected pieces |
| Account | City, units, password, export, deletion |

## Deploy

Copy `.env.example` and set:

- `DATABASE_URL`: any Postgres 13 or newer. Tables are created on first start. Required on hosts without a permanent disk, such as Vercel. Photos are stored here too.
- `APP_URL`: the public address, used in password reset links and for secure cookies.
- Behind your own proxy (nginx, Caddy), have it replace the `X-Forwarded-For` header with the visitor's address and pass `X-Forwarded-Proto` and `Host`. Attempt limits per address and cross-site checks rely on them. Vercel does this already.
- `SMTP_URL`, `MAIL_FROM`: outgoing mail. Until set, reset links are only printed in the server log.

Weather and city search come from Open-Meteo without a key. Its free service is for non-commercial use, so get their paid plan before charging for the app.

## Where things are

| Path | Contents |
|---|---|
| `src/lib/engine.ts` | Outfit scoring: colour, pattern, warmth, rest, novelty |
| `src/lib/trips.ts`, `stats.ts` | Packing and wear statistics |
| `src/lib/image-core.ts` | Background removal and colour detection, in the browser |
| `src/lib/catalog.ts` | Garment types and their default warmth and occasions |
| `src/server` | Database, sign-in, data access, weather |
| `src/components/store.tsx` | Client state and saving |

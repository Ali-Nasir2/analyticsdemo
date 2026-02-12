# Real-Time Analytics Dashboard (V1: No DB)

A premium, techy real-time analytics dashboard demo built with **Next.js (App Router)**, **TypeScript**, **Tailwind**, **Recharts**, and **Framer Motion**.

This version intentionally uses **no database** and **no external services**. A synthetic event stream is generated on-demand (server-side) and aggregated in memory.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000

## Deploy to Vercel

1. Push this repo to GitHub.
2. Import it in Vercel.
3. Deploy (no env vars needed).

## About “in-memory demo mode”

Because this runs on serverless infrastructure, the in-memory analytics state can reset due to cold starts, scaling, or redeploys.
The UI is designed to handle this gracefully, and will show the last reset time.

## Controls

- **Rate** slider changes events/sec.
- **Inject Spike** boosts purchases and revenue briefly.
- **Error Burst** temporarily increases errors and latency.
- **Traffic Surge** increases traffic volume.
- **Reset** clears the stream.

## V2 idea (if you want persistence)

Add a Postgres DB (Neon/Supabase/Vercel Postgres) and store:
- raw events (optional)
- per-second aggregates (time buckets)

Then the same dashboard can show longer history (hours/days) and accurate “top” queries.

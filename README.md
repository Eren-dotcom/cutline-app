# CutLine — Mission Control, Not Chat



Paste a brief, get a generated interactive OpenUI board instead of a chat reply. Built for the OpenUI **Burn The Chat** buildathon.

## How it works

1. `lib/cutline/templates.ts` detects the brief type (hackathon / launch / trip / custom mission) and builds a spec.
2. `lib/cutline/planner.ts` ranks scope against the Hours / Budget / Risk levers and places the cut line.
3. `lib/cutline/program.ts` emits an **OpenUI Lang** program (`root = Board(...)`) — different briefs produce structurally different component trees.
4. `components/cutline/library.tsx` defines the component library with `defineComponent` + `createLibrary`; `<Renderer response library onAction />` renders it.
5. Generated buttons use `@ToAssistant("...")`; every `onAction` is logged in the Action log and regenerates the program.

Live data: Open-Meteo weather (trip board) and Monid price floor (bring your own key, stored in `localStorage` only, proxied through `/api/monid/*` to avoid CORS). No fake prices — no key, no number.

State persists to `localStorage` and the URL hash, so **Share board** copies a link that restores the exact board.

## 90-second demo script

1. Open the app — the **This Hackathon** chip is loaded: GO/HOLD/NO-GO flight strip, ticking countdown to Dec 20 2026 11:59pm PT, ranked cut list, max 3 risks.
2. Drag **Hours** from 10 to 2.5 and hit **Replan**. Watch the dashed CUT LINE move up, the committed counter drop, and the slack lamp go green → amber → red. Check the Action log: `onAction · …` then `Regenerated · replan`.
3. Click a row below the line to pin it to SHIP (click again → CUT, again → auto). The line re-flows around the pin.
4. Lower **Risk** to 2 — high-risk items get cut and the risk panel updates.
5. Click **Product Launch** — the layout changes to budget hero, checklist and metrics. Click **Weekend Trip** — itinerary plus live Open-Meteo weather.
6. Paste your Monid key in the teal panel, run "MacBook Pro price", then **Apply to board** — the floor becomes a budget reserve.
7. Open **Generated OpenUI Lang** to show the program, then **Share board** to copy a restorable link.

## Run locally

```bash
pnpm install
pnpm dev
```
**Live:** https://cutline-app-one.vercel.app/

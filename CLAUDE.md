# TripPilot with Trip Shield

VoyageHack 4.0 (TBO) round 2 prototype for Team Winners. Problem statement: Virtual Travel Agent / Travel Agent Copilot. Deadline 24 Dec 2026.

## How it works
- `lib/agent.js` is the chat agent. It tries the NVIDIA model first and falls back to rules (`lib/parse.js`). Prices and totals always come from code, never from the model.
- `lib/planner.js` builds and prices itineraries within the budget. `lib/shield.js` handles flight-delay impact, minimum-cost repair options and applying them.
- `lib/data.js` holds the sample inventory: 11 Indian departure cities; Dubai, Singapore, Bali and Goa as destinations. Hotels, tours and transfers carry a `city` field.
- `npm run smoke` exits non-zero on any failed check; run it with `DEMO_MODE=scripted` to test the rules backup.
- `/api/health?version=1` returns the live commit, used to confirm a Vercel deploy went out.
- Bookings live in browser localStorage, and there is no database.

## Rules
- The AI is NVIDIA NIM through `NVIDIA_API_KEY`, set in Vercel env vars only. Never commit a key. The default model is `nvidia/nemotron-3.5-super-vl-120b-a12b`, with thinking off; if it fails or takes over 12s, `nvidia/nemotron-3.5-lightning-30b-a3b` answers, then the rules backup. NVIDIA retires models, so check `/api/health?list=1` and `/api/health` on the live site, and compare candidates with `/api/health?eval=1&model=<id>` (hard messages in `lib/evalcases.js`) before switching. Nemotron 3 Ultra stopped answering on 24 Dec 2026.
- The model reads the conversation and must quote the traveller's words for each fact it extracts (`evidence`). Code keeps a fact only if a keyword or that quote backs it, within sane limits; the rules backup fills gaps.
- Live site: https://trippilot-tripshield.vercel.app. Vercel auto-deploys `main`.
- Vercel Hobby blocks deploys whose commit author isn't the repo owner. Commit as `JaivalShukla123 <353428237+JaivalShukla123@users.noreply.github.com>`.
- The owner won't spend money, so use only free tiers.
- Say "minimum cost" for Trip Shield fixes, never "₹0". Model output must not invent prices, dates or party size.
- Check with `npm run build` and `npm run smoke` before pushing.

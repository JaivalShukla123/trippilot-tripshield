# TripPilot with Trip Shield

A virtual travel agent copilot for TBO (VoyageHack 4.0, Team Winners). It covers the whole trip:

1. **Plan and book:** the traveller describes the trip in plain words. The agent asks follow-up questions for anything it still needs, builds a day-by-day itinerary of flights, hotel, transfers and activities with live totals against the budget, and changes it on request ("make it cheaper", "skip the safari"). It books only after the traveller confirms.
2. **My trips:** shows bookings and confirmation numbers, answers questions ("what time is my pickup?"), and handles cancellations by showing the refund under the supplier's rules before asking for confirmation.
3. **Trip Shield:** watches the flight. When a delay comes in, it finds every booking the delay breaks and builds a fix plan. For each one it picks the lowest-cost fix the supplier rules allow and shows the cost. The agent approves with one tap, the changes go out by supplier API, then by template message, then to the ops desk, and the traveller gets a WhatsApp update.

## What is real and what is simulated
| Part | Status |
|---|---|
| Understanding the traveller, follow-up questions, summaries, trip Q&A, traveller messages | NVIDIA NIM model (default `nvidia/nemotron-3.5-lightning-30b-a3b`, change with `NVIDIA_MODEL`) |
| Itinerary building, budget fitting, pricing maths | Real code (`lib/planner.js`) |
| Disruption impact and minimum-cost repair planning | Real code (`lib/shield.js`) |
| Flights, hotels, transfers, tours, supplier rules | Sample TBO-style inventory (`lib/data.js`) |
| Supplier confirmations, flight delay feed | Simulated (a "Simulate delay" demo control) |

The rules backup (`lib/parse.js`) means the app still works with no key, with an expired quota or when the model times out. Numbers always come from code, never from the model.

## Run locally
```bash
npm install
cp .env.example .env.local   # add your NVIDIA key, or leave it empty for rules mode
npm run dev                  # http://localhost:3000
npm run smoke                # plan, book, delay and repair in the terminal
```

## Deploy free
1. Push this folder to a GitHub repo.
2. On vercel.com (Hobby plan, free), use **Add New → Project** and import the repo.
3. Under **Settings → Environment Variables**, add `NVIDIA_API_KEY`, then redeploy.

Bookings are kept in the browser (localStorage), so no database is needed for the demo. The ↺ button clears them.

## Demo script (about 3 minutes)
1. Plan & book: click "5 nights in Dubai in Feb, family of 4 from Mumbai, budget ₹3L", then "Skip the safari", then "Book it", then Confirm.
2. My trips: ask "What time is my pickup?", then "Cancel the Burj Khalifa visit" to see the refund rule. Press Keep it.
3. Trip Shield: set the delay to 3h 40m and press Simulate delay. Three bookings are hit, and the lowest-cost plan is ₹1,020 against a worst case of ₹10,070. Press Approve all fixes and show the timeline and WhatsApp message.

## Checking the AI connection
Open `/api/health` on the deployed site. It shows whether the key is set and whether the model answered, without ever showing the key.

## Structure
- `app/page.js`: the three screens
- `app/api/*`: chat, book, ask, cancel, shield/plan, shield/approve
- `lib/agent.js`: the conversation agent (model first, rules backup)
- `lib/planner.js`: the itinerary and budget optimiser
- `lib/shield.js`: disruption detection, repair options and the audit log
- `lib/data.js`: sample inventory and supplier change rules

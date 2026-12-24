# TripPilot with Trip Shield

A virtual travel agent copilot for TBO (VoyageHack 4.0, Team Winners). It covers the whole trip, from the first "where should we go?" to fixing a cancelled flight on the day.

Live: https://trippilot-tripshield.vercel.app · New here? Start with [GUIDE.md](GUIDE.md), a 10-minute tour.

## Features

**Plan and book**
- Four destinations (Dubai, Singapore, Bali, Goa) from 11 Indian cities, each with its own flights, hotels, transfers, tours and supplier rules.
- Inspiration: a traveller who hasn't picked a place ("somewhere warm in May, ₹2L for two") gets two or three matching destinations, each with a one-line reason and a rough total. One tap picks a destination and builds the plan.
- The traveller describes the trip in plain words. The agent asks for anything it still needs, then builds a day-by-day plan priced against the budget.
- Two options to pick from: the best match, plus a cheaper "Saver" with a different hotel (or an "Upgrade" with a higher-star hotel when there's no real saving). The plan is written as short points (flight, hotel with its star rating, transfers, each day, total), and either option can be viewed or booked with one tap or by saying "book option B".
- Edits in chat ("make it cheaper", "skip the safari", "add the Night Safari").
- Compare and swap: every flight and hotel in the plan has a Compare link. It lists the other options with the price difference and the cancellation policy, and one tap swaps one in. Typing "show me other hotels" opens the same list.
- Price re-check before booking: each supplier is asked again. About 1 time in 5 a price moves or a tour sells out. The changed lines are shown, and nothing is booked until the traveller accepts the new total.

**My trips**
- Bookings with confirmation numbers, and answers to questions about the trip ("what time is my pickup?").
- Changes: "change hotel dates", "add a tour on day 3", "move my flight a day later" and "move my return flight a day later". Each change shows the fare difference, fees and refunds under the supplier's rule, and asks for confirmation. Only then are the trip and its log updated.
- Cancellations show the refund under that supplier's own rules before asking.
- Download voucher: each booking has a one-page PDF voucher, made in the browser with jsPDF. It needs no paid service.

**Trip Shield (agent side)**
- Dashboard of every trip with its status: on track, at risk, or fixed. "Load demo data" adds three sample trips.
- Three kinds of disruption:
  - **Flight delayed:** from 1 hour to 24 hours. Works out which pickups, hotel check-ins and tours the delay breaks. Past 6 hours, earlier flights are offered too, assuming the airline allows a free move (DGCA rules cover this only for domestic flights with a day's notice), each costed with its knock-on fixes.
  - **Flight cancelled:** rebooks the next flight on the same route and re-plans the day around the new arrival.
  - **Traveller missed the flight:** the airline's next flight for its change fee, or a new seat on another airline, plus a free fix that stops the airline cancelling the return after a no-show.
  - **Tour cancelled by supplier:** offers a similar tour or a full refund.
- Every fix is the minimum-cost option the supplier rules allow. The agent can change any option, and nothing goes out until they approve. Changes go out by supplier API first, then by template message, then to the ops desk. The traveller gets a WhatsApp-style update.

**Polish**
- A typing indicator, a layout that works on a 390px phone, and empty and error states on every screen.

## What is real and what is simulated
| Part | Status |
|---|---|
| Understanding the traveller, follow-up questions, summaries, trip Q&A, traveller messages | NVIDIA NIM model (default `nvidia/nemotron-3.5-super-vl-120b-a12b`, falling back to `nvidia/nemotron-3.5-lightning-30b-a3b`; change them with `NVIDIA_MODEL` and `NVIDIA_FALLBACK_MODEL`). The model reads the whole conversation, so short answers like "for 2" or "both adults" work, and it must quote the traveller's words for every fact it extracts |
| Itinerary building, budget fitting, destination ranking, pricing, fees and refunds | Real code (`lib/planner.js`, `lib/inspire.js`, `lib/modify.js`, `lib/trips.js`) |
| Disruption impact and minimum-cost repair planning | Real code (`lib/shield.js`) |
| Flights, hotels, transfers, tours, supplier rules | Sample TBO-style inventory (`lib/data.js`) |
| Supplier price changes, sell-outs, flight delays and cancellations | Simulated |

The model only reads text and writes wording. Every price, total, fee, refund and policy comes from code and data. If the model is down, has no key or times out, the rules backup (`lib/parse.js`) takes over and the app keeps working.

## Run locally
You need Node.js 20 or later. No database or paid account is needed.
```bash
npm install
cp .env.example .env.local      # add your NVIDIA key, or leave it empty for rules mode
npm run dev                     # http://localhost:3000
npm run smoke                   # end-to-end checks (same as npm test); exits non-zero on any failure
DEMO_MODE=scripted npm run smoke  # the same checks with the rules backup only
```

## Deploy free
1. Push this folder to a GitHub repo.
2. On vercel.com (Hobby plan, free), use **Add New → Project** and import the repo.
3. Under **Settings → Environment Variables**, add `NVIDIA_API_KEY`, then redeploy.

Bookings are kept in the browser (localStorage), so the demo needs no database. The ↺ button clears them.

## Limits
- Parties of up to 9 adults and 8 children, trips of 1 to 30 nights. Outside that, the agent says so and asks again.
- Four destinations and 11 departure cities (sample inventory).

## Demo script (about 5 minutes)
1. **Inspiration.** On Plan & book, type "Somewhere warm in May for a couple from Delhi, budget ₹2L". Point out the three destination cards with reasons and rough totals, then pick Singapore and answer "4 nights" when asked.
2. **Compare.** Press Compare hotels on the hotel line. Show the price difference and cancellation policy, then swap to another hotel. Type "show me other flights" to open the same list for flights.
3. **Re-check.** Open the site with `?recheck=price` (or `?recheck=soldout`) so the supplier change always happens. Type "Book it". The changed line shows the old price struck through, and the button reads "Accept ₹X and book". Type a lead traveller name and press it.
4. **My trips.** Tap "Move my flight a day later". It shows the fare difference, the tours that move or are refunded, and the airline's rule. Press Confirm. Then try "Add a tour on day 3" and "Change hotel dates". Press Download voucher on any booking.
5. **Trip Shield.** Press Load demo data. The Mehta family (Dubai) shows At risk. Open it and press Review fix plan: three bookings are hit, and the minimum-cost plan is ₹1,020 against a worst case of ₹10,070. Approve, then show the timeline and the WhatsApp message.
6. **More disruptions.** On the same trip, try a 15h delay (earlier flights appear), then "Traveller missed the flight", then "Flight cancelled" and press Simulate. Show the rebooking options with ground costs. Then pick "Tour cancelled by supplier" to show a similar tour against a refund.

## Checking the AI connection
- `/api/health` shows whether the key is set and whether the model answered. It never shows the key.
- `/api/health?list=1` lists the models NVIDIA serves now, for when a model is retired.
- `/api/health?version=1` returns the deployed commit.
- `/api/health?eval=1&model=<id>` runs ten hard-to-read messages (Hinglish, typos, "60k per person", "me, my wife and my parents") against one model, to compare models before switching.

## Structure
- `app/page.js`: the three screens (Plan & book, My trips, Trip Shield)
- `app/api/*`: chat, options, swap, recheck, book, ask, modify, cancel, demo, shield/plan, shield/approve, health
- `lib/agent.js`: the conversation agent (model first, rules backup)
- `lib/parse.js`: the rules backup for reading the traveller's words
- `lib/planner.js`: itinerary building, budget fitting, compare and swap
- `lib/inspire.js`: destination suggestions
- `lib/recheck.js`: the price re-check before booking
- `lib/trips.js`, `lib/modify.js`: booking, trip questions, changes and cancellations
- `lib/voucher.js`: PDF vouchers
- `lib/shield.js`: disruption impact, repair options and the audit log
- `lib/demo.js`: the three sample trips
- `lib/data.js`: sample inventory and supplier rules

# TripPilot with Trip Shield: a 10-minute guide

Thanks for taking a look. TripPilot is our entry for VoyageHack 4.0 (TBO), under the Virtual Travel Agent / Travel Agent Copilot problem statement. It's a copilot for TBO travel agents: it plans and books a trip from a request typed in plain words, and handles changes after booking. When something goes wrong on the day, like a late flight, a missed flight or a cancelled tour, it works out what else breaks and lines up the cheapest fix the supplier rules allow. The agent approves before anything goes out.

Open it here, on a laptop or a phone. There's no login: https://trippilot-tripshield.vercel.app

## Ten minutes, in order

1. **Plan a trip.** Type a request the way a customer would say it, for example "Singapore with the kids, 4 nights from Chennai in May, 2 adults 2 kids, ₹3.5L", or tap a destination photo and pick the dates, travellers and budget. If something's missing, it asks. You get two priced options, usually the best match and a cheaper one.
2. **Leave the destination open.** "Somewhere warm in May for a couple from Delhi, budget ₹2L" gets you two or three places, each with a reason and a rough total.
3. **Change it by chatting.** Try "make it cheaper", "show me other hotels", or "skip" followed by any activity in the plan. The Compare link on the hotel or flight line lists the alternatives with the price difference and the cancellation rules.
4. **Book it.** Say "book it". Every supplier is asked for the price again first, and about one time in five something has moved: a fare goes up or a tour sells out. Nothing is booked until the new total is accepted. Add a lead traveller name and confirm.
5. **Manage the booking.** Under My trips, ask "What time is my pickup?" or tap "Move my flight a day later". You see the change fee, the fare difference and any refunds before you confirm. Each booking has a PDF voucher.
6. **Trip Shield.** This is the part we'd most like you to see. Open Trip Shield, press Load demo data, and open the Mehta family trip marked At risk. Press Review fix plan. A 3h 40m delay on their Dubai flight knocks out the airport pickup, the hotel check-in and a dinner cruise. The plan fixes all three for ₹1,020, where the most expensive way of handling it would cost ₹10,070. Approve it and you'll see each supplier step and the WhatsApp message the family gets.
7. **Break it some more.** The demo control on the same trip lets you try a 15-hour delay, a missed flight, a cancelled flight, or a tour the supplier pulls.

## What's real and what isn't

One rule we held to: the AI never sets a price. It reads what the customer typed and writes the replies. Every fare, fee and refund comes from code.

| Part | What it is |
|---|---|
| Reading what the customer types, follow-up questions, trip questions, traveller messages | Real AI: NVIDIA Nemotron on the free tier, with a rules-based backup if the model is slow or down |
| Building and pricing itineraries, fitting the budget, change fees, refunds, choosing the cheapest fix | Real code |
| Flights, hotels, transfers, tours and supplier rules | Sample TBO-style data: 11 Indian departure cities, and Dubai, Singapore, Bali and Goa as destinations |
| Price changes, sell-outs, delays and cancellations | Simulated, so we can show them on demand |
| Payments and accounts | Not built. Bookings live in your browser, and the ↺ button clears them |

## Limits you might run into

It only knows those four destinations and 11 departure cities. Groups can be up to 9 adults and 8 children, and trips 1 to 30 nights.

The AI sometimes takes a few seconds. After 15 seconds it hands over to a smaller model and then to the rules backup, and the badge at the top of the chat tells you which one answered.

Bookings stay in the browser you made them in, so a trip booked on your phone won't show up on your laptop.

## What we'd love your take on

1. Does this match how a TBO agent works day to day? What would they want on screen that isn't there?
2. Are these the right disruptions for Trip Shield to handle? And should the agent approve every fix, or should small ones go through on their own?
3. For the final pitch, what should we lead with: planning, changes after booking, or Trip Shield?
4. Anything that confused you or broke. A screenshot and what you typed is plenty.

Thanks,
Team Winners

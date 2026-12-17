# TripPilot with Trip Shield: guide for mentor review

**Team Winners · VoyageHack 4.0 (TBO) · Problem statement: Virtual Travel Agent / Travel Agent Copilot**

Live app: https://trippilot-tripshield.vercel.app (no login, works on a laptop or a phone)

## The idea in one line
A copilot for TBO travel agents that plans and books a trip from a plain-language request, handles changes after booking, and when something breaks on the day (a delayed or cancelled flight, a missed flight, a cancelled tour) works out what else breaks and proposes the minimum-cost fix for the agent to approve.

## Try it in 10 minutes
1. **Plan & book.** Type a request in your own words, for example *"Singapore with the kids, 4 nights from Chennai in May, 2 adults 2 kids, ₹3.5L"*, or tap one of the starter chips. If something is missing, the agent asks for it. You get two priced options (best match and a cheaper or upgraded one), written as short points.
2. **Not sure where to go?** Try *"Somewhere warm in May for a couple from Delhi, budget ₹2L"*. You get two or three destinations with a reason and a rough total each.
3. **Edit in chat.** *"Make it cheaper"*, *"skip the"* plus an activity name, *"show me other hotels"*, or press **Compare hotels** on the hotel line to swap one in.
4. **Book.** Say *"book it"*. Every supplier price is re-checked first; about 1 time in 5 a price moves or a tour sells out, and nothing is booked until the new total is accepted. Add a lead traveller name and confirm.
5. **My trips.** Ask *"What time is my pickup?"*, or tap *"Move my flight a day later"*. You see the change fee, fare difference and refunds under each supplier's rule before you confirm. Download a PDF voucher for any booking.
6. **Trip Shield (the agent's view).** Press **Load demo data**. Open the Mehta family trip (At risk) and press **Review fix plan**: a 3h 40m delay breaks the airport pickup, hotel check-in and a dinner cruise. The plan fixes all three for ₹1,020 against a worst case of ₹10,070. Approve it and see the supplier steps and the WhatsApp-style message to the traveller.
7. **Other disruptions.** On the same trip, use the demo control to try a 15h delay, "Traveller missed the flight", "Flight cancelled" and "Tour cancelled by supplier".

## What is real and what is simulated
| Part | Status |
|---|---|
| Reading the traveller's words, follow-up questions, trip Q&A, traveller messages | Real AI (NVIDIA Nemotron on a free tier), with a rules-based backup so the app keeps working if the model is slow or down |
| Itinerary building, budget fitting, pricing, change fees, refunds, minimum-cost repair planning | Real code. Every price, fee and refund comes from code, never from the AI |
| Flights, hotels, transfers, tours and supplier rules | Sample TBO-style inventory: 11 Indian departure cities; Dubai, Singapore, Bali and Goa |
| Supplier price changes, sell-outs, delays and cancellations | Simulated, so they can be shown on demand |
| Bookings | Kept in the browser (no database, no payment). The ↺ button clears them |

## Known limits
- Only the four destinations and 11 departure cities above.
- Parties of up to 9 adults and 8 children, trips of 1 to 30 nights.
- The AI can take a few seconds to answer. If it takes longer than 15s, a smaller model and then the rules backup answer instead; the badge at the top of the chat shows which one answered.
- Bookings are per browser, so a trip booked on your phone won't show on your laptop.

## Where your feedback helps most
1. **Agent workflow.** Does this match how a TBO agent actually works? What would they need on screen that isn't there?
2. **Trip Shield.** Are delays, cancellations, missed flights and cancelled tours the right disruptions to cover? Is "the agent approves, then suppliers are contacted" the right level of control?
3. **Pitch.** Which part should lead the demo for judges: planning, post-booking changes or Trip Shield?
4. **Anything confusing or broken.** A screenshot and the message you typed is plenty.

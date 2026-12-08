// One-page PDF voucher for a booked item, made in the browser with jsPDF (free, no server).
// Policies come from the same inventory data the booking used.
import { FLIGHTS, HOTELS, TOURS, TRANSFERS, CITIES } from "./data.js";

// jsPDF's built-in fonts only cover Latin-1, so swap the symbols the app uses.
const clean = (s) => String(s ?? "").replace(/★/g, "-star").replace(/→/g, "to").replace(/₹/g, "INR ").replace(/[–—]/g, "-").replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "");
const money = (n) => "INR " + Math.round(n).toLocaleString("en-IN");
const longDate = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const TYPE = { flight: "Flight", hotel: "Hotel", transfer: "Airport transfer", tour: "Activity" };

export function policyFor(item) {
  if (item.type === "flight") {
    const f = FLIGHTS.find((x) => x.id === item.refId);
    if (!f) return "";
    return `${f.refundable ? "Refundable fare; the airline keeps 30% on cancellation." : "Non-refundable fare; only taxes are returned on cancellation."} Date change ${f.changeFee ? `INR ${f.changeFee.toLocaleString("en-IN")} per person` : "free"} plus any fare difference. Baggage ${f.baggage}.`;
  }
  if (item.type === "hotel") { const h = HOTELS.find((x) => x.id === item.refId); return h ? `${h.cancel}. Check-in from ${h.checkIn}. Present this voucher and a photo ID at reception.` : ""; }
  if (item.type === "transfer") { const t = TRANSFERS.find((x) => x.id === item.refId); return t ? `Free cancellation up to 6h before pickup. ${t.tracksFlights ? "The driver tracks your flight." : `Waiting beyond 60 minutes is charged at INR ${t.waitFeePerHour}/hour.`} Meet the driver at arrivals.` : ""; }
  const t = TOURS.find((x) => x.id === item.refId);
  return t ? `Free cancellation up to ${t.freeCancelHoursBefore}h before the start, then ${t.cancelRefundPct}% back. Free date change up to ${t.freeChangeHoursBefore}h before${t.changeFee ? `, then INR ${t.changeFee} per person` : ""}. Arrive 15 minutes early.` : "";
}

export async function downloadVoucher(trip, item) {
  const doc = await buildVoucher(trip, item);
  doc.save(`Voucher-${item.confirmation}.pdf`);
}

export async function buildVoucher(trip, item) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210, M = 16;
  let y = 0;

  // Header band.
  doc.setFillColor(21, 101, 216); doc.rect(0, 0, W, 34, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold"); doc.setFontSize(20); doc.text("TripPilot", M, 15);
  doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.text("Travel voucher", M, 22);
  doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.text(clean(TYPE[item.type] || "Booking"), W - M, 15, { align: "right" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.text(`Ref ${clean(item.confirmation)}`, W - M, 22, { align: "right" });
  y = 46;

  // Status strip.
  const cancelled = item.status === "Cancelled";
  doc.setFillColor(...(cancelled ? [253, 236, 236] : [230, 246, 238])); doc.roundedRect(M, y - 6, W - 2 * M, 11, 2, 2, "F");
  doc.setTextColor(...(cancelled ? [214, 69, 69] : [27, 138, 90])); doc.setFont("helvetica", "bold"); doc.setFontSize(11);
  doc.text(clean(`${(item.status || "Confirmed").toUpperCase()}  ·  Booking ${trip.id}`), M + 4, y + 1);
  y += 16;

  const label = (txt) => { doc.setTextColor(91, 107, 130); doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.text(clean(txt).toUpperCase(), M, y); y += 5; };
  const body = (txt, size = 11, bold = false) => {
    doc.setTextColor(20, 33, 61); doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(size);
    const lines = doc.splitTextToSize(clean(txt), W - 2 * M);
    doc.text(lines, M, y); y += lines.length * (size * 0.45) + 4;
  };

  label("Service"); body(item.title, 15, true);
  body(item.detail);

  // Key facts in two columns.
  const facts = [
    ["Date", longDate(item.date)], ["Time", `${item.time} local`],
    ["Lead traveller", trip.traveller], ["Travellers", `${trip.adults} adult${trip.adults > 1 ? "s" : ""}${trip.children ? `, ${trip.children} child${trip.children > 1 ? "ren" : ""}` : ""}`],
    ["Supplier", item.supplier || "-"], ["Trip", `${trip.origin} to ${trip.destination}, ${longDate(trip.startDate)}, ${trip.nights} nights`],
  ];
  y += 2;
  doc.setDrawColor(223, 230, 240); doc.line(M, y - 4, W - M, y - 4);
  for (let i = 0; i < facts.length; i += 2) {
    for (let c = 0; c < 2; c++) {
      const [k, v] = facts[i + c]; const x = M + c * ((W - 2 * M) / 2);
      doc.setTextColor(91, 107, 130); doc.setFontSize(9); doc.setFont("helvetica", "normal"); doc.text(clean(k).toUpperCase(), x, y);
      doc.setTextColor(20, 33, 61); doc.setFontSize(11); doc.setFont("helvetica", "bold");
      doc.text(doc.splitTextToSize(clean(v), (W - 2 * M) / 2 - 4)[0], x, y + 5.5);
    }
    y += 14;
  }
  doc.line(M, y - 4, W - M, y - 4);
  y += 4;

  label("Amount paid"); body(money(item.cost), 14, true);
  label("Cancellation and change rules"); body(policyFor(item));
  const dest = Object.values(CITIES).find((c) => c.name === trip.destination);
  label("Good to know");
  body(`Times are local${dest ? ` (UTC${dest.tz})` : ""}. Keep this voucher on your phone or printed. For changes, message your travel agent in TripPilot and quote ${item.confirmation}.`);

  // Footer.
  doc.setDrawColor(223, 230, 240); doc.line(M, 276, W - M, 276);
  doc.setTextColor(91, 107, 130); doc.setFontSize(8); doc.setFont("helvetica", "normal");
  doc.text(clean(`Issued ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })} IST · Booking ${trip.id}`), M, 282);
  doc.text("VoyageHack 4.0 prototype with sample inventory. Not valid for travel.", M, 287);
  return doc;
}

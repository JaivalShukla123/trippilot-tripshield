"use client";
import { useEffect, useRef, useState } from "react";
import { TOURS } from "../lib/data.js";

// Line icons on a 24px grid (plane from Lucide, ISC licence), so they share one stroke weight with the type.
const PATHS = {
  flight: "M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z",
  hotel: "M3 20V5M3 15h18v5M3 11h7a2 2 0 0 1 2 2v2M12 11h6a3 3 0 0 1 3 3v1M6.5 10.8a1.8 1.8 0 1 0 0-.1",
  transfer: "M3 16V8a2 2 0 0 1 2-2h10l5 5v5h-2M3 16h2m4 0h5M3 11h17M7 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm9 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  tour: "M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4V7ZM14 7v10",
  shield: "M12 3 4.5 6v5.5c0 4.5 3.2 8.3 7.5 9.5 4.3-1.2 7.5-5 7.5-9.5V6L12 3Zm-3.5 9 2.5 2.5 4.5-5",
};
const Icon = ({ k, size = 20 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[k]} /></svg>;
const dayDate = (iso) => { const d = new Date(iso + "T00:00:00Z"); return isNaN(d) ? iso : d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }); };
const inr = (n) => "₹" + Math.round(n || 0).toLocaleString("en-IN");
const post = async (url, body) => { const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); if (!r.ok) throw new Error("Request failed"); return r.json(); };
const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

function Typing({ label }) {
  return <div className="m a typing" aria-label={label}><span className="dots"><i /><i /><i /></span><span className="mute" style={{ fontSize: 13 }}>{label}</span></div>;
}

function Options({ opts, onSwap, onClose, busy }) {
  const label = opts.kind === "hotel" ? "hotels" : "flights";
  return (
    <div className="opts pop">
      <div className="row"><b>Compare {label}</b><span className="mute" style={{ fontSize: 12 }}>Whole-trip price change · cancellation policy</span><span className="sp" /><button className="x" onClick={onClose} aria-label="Close">×</button></div>
      {opts.loading && <div className="mute" style={{ padding: 10 }}>Loading {label}…</div>}
      {opts.err && <div className="errbox">{opts.err}</div>}
      {opts.list?.map((o) => (
        <div key={o.id} className={"opt " + (o.current ? "on" : "")} style={{ cursor: "default" }}>
          <div style={{ flex: 1, minWidth: 0 }}><b>{o.name}</b>{o.current && <span className="pill" style={{ marginLeft: 6 }}>Current</span>}<br /><small>{o.sub}</small><br /><small>{o.policy}</small></div>
          <div style={{ textAlign: "right" }}>
            <div className="cost" style={{ color: o.current ? "var(--mute)" : o.diff > 0 ? "var(--bad)" : "var(--ok)" }}>{o.current ? inr(o.total) : `${o.diff > 0 ? "+" : o.diff < 0 ? "−" : "±"}${inr(Math.abs(o.diff))}`}</div>
            {o.overBudget && !o.current && <small style={{ color: "var(--warn)" }}>over budget</small>}
            {!o.current && <div><button className="btn sm" disabled={busy} onClick={() => onSwap(o)}>Switch</button></div>}
          </div>
        </div>))}
    </div>);
}

function Items({ items, showStatus, onCompare, onVoucher }) {
  const days = [...new Set(items.map((i) => i.day))].sort((a, b) => a - b);
  return days.map((d) => (
    <div className="day" key={d}><h4><span>Day {d + 1}</span>{dayDate(items.find((i) => i.day === d).date)}</h4>
      {items.filter((i) => i.day === d).map((i, k) => (
        <div className={"item " + i.type} key={k} style={i.status === "Cancelled" ? { opacity: .5 } : null}>
          <div className="tm">{i.time}</div>
          <div className="ico"><Icon k={i.type} /></div>
          <div className="body"><div className="t">{i.title}{showStatus && i.status && <span className={"st " + i.status.split(" ")[0]}>{i.status}</span>}</div>
            <div className="d">{i.detail}{i.confirmation ? ` · Ref ${i.confirmation}` : ""}</div>
            {onCompare && (i.type === "hotel" || i.type === "flight") && <button className="link" onClick={() => onCompare(i.type)}>Compare {i.type === "hotel" ? "hotels" : "flights"}</button>}
            {onVoucher && i.confirmation && i.status !== "Cancelled" && <button className="link" onClick={() => onVoucher(i)}>⬇ Download voucher</button>}</div>
          <div className="c">{i.was !== undefined && i.was !== i.cost && <s className="mute" style={{ fontWeight: 400, marginRight: 6 }}>{inr(i.was)}</s>}{inr(i.cost)}</div>
        </div>))}
    </div>));
}

function Plan({ state, setState, onBooked }) {
  const [text, setText] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [opts, setOpts] = useState(null);
  const end = useRef(null);
  const openOptions = async (kind, itinerary = state.itinerary) => {
    if (!itinerary) return;
    setOpts({ kind, loading: true });
    try { const r = await post("/api/options", { itinerary, kind, budget: state.prefs.budget }); setOpts({ kind, list: r.options }); }
    catch { setOpts({ kind, err: "Couldn't load the options. Try again." }); }
  };
  const swap = async (o) => {
    setBusy(true);
    try {
      const r = await post("/api/swap", { itinerary: state.itinerary, kind: opts.kind, id: o.id, prefs: state.prefs });
      setState({ ...state, itinerary: r.itinerary, prefs: r.prefs, messages: [...state.messages, { role: "assistant", content: r.reply }] });
      setOpts(null);
    } catch { setOpts({ ...opts, err: "That option isn't available any more. Pick another." }); }
    setBusy(false);
  };
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [state.messages, busy]);
  const send = async (msg) => {
    if (!msg.trim() || busy) return;
    const messages = [...state.messages, { role: "user", content: msg }];
    setState({ ...state, messages }); setText(""); setBusy(true); setErr("");
    try {
      const r = await post("/api/chat", { message: msg, prefs: state.prefs, itinerary: state.itinerary, history: state.messages });
      setState({ ...state, messages: [...messages, { role: "assistant", content: r.reply, action: r.action, options: r.options }], prefs: r.prefs, itinerary: r.itinerary ?? state.itinerary, mode: r.usedModel ? "AI model" : "Rules backup" });
      if (r.action === "recheck") { await recheck({ ...state, messages: [...messages, { role: "assistant", content: r.reply }], prefs: r.prefs, itinerary: r.itinerary ?? state.itinerary, mode: r.usedModel ? "AI model" : "Rules backup" }); return; }
      if (r.action === "show_options") openOptions(r.kind, r.itinerary ?? state.itinerary);
      else if (r.itinerary !== state.itinerary) setOpts(null);
    } catch { setErr("Couldn't reach the agent. Try again."); setState({ ...state, messages }); }
    setBusy(false);
  };
  // Re-prices every item before booking. ?recheck=price or ?recheck=soldout in the URL forces a change for demos.
  const recheck = async (base) => {
    setBusy("Re-checking prices"); setOpts(null);
    try {
      const force = new URLSearchParams(window.location.search).get("recheck") || undefined;
      const r = await post("/api/recheck", { itinerary: base.itinerary, force });
      setState({ ...base, itinerary: r.itinerary, messages: [...base.messages, { role: "assistant", content: r.summary, action: "confirm_booking", changed: r.changed }] });
    } catch {
      setState({ ...base, messages: [...base.messages, { role: "assistant", content: "I couldn't reach the suppliers to re-check prices, so I haven't booked anything. Try \"book it\" again in a moment." }] });
    }
    setBusy(false);
  };
  const confirm = async () => {
    setBusy(true);
    try { const trip = await post("/api/book", { itinerary: state.itinerary, traveller: state.prefs.children ? "Mehta family" : "Mr Mehta" }); onBooked(trip); }
    catch { setErr("Booking failed. Nothing was charged."); }
    setBusy(false);
  };
  const it = state.itinerary; const last = state.messages[state.messages.length - 1];
  const starters = ["Somewhere warm in Feb for 4 days, ₹1.5L", "5 nights in Dubai in Feb, family of 4 from Mumbai, budget ₹3L","Singapore with the kids, 4 nights from Chennai in May, 2 adults 2 kids, ₹3.5L", "Honeymoon in Bali, 5 nights from Delhi in June, ₹3 lakh, love food", "Goa long weekend from Pune, 3 nights in Dec, 2 adults, ₹60k"];
  const short = (n) => n.split(/,| with| and /)[0];
  const planTours = it ? it.items.filter((i) => i.type === "tour").map((i) => i.refId) : [];
  const firstTour = TOURS.find((t) => t.id === planTours[0]);
  const extraTour = it ? TOURS.find((t) => t.city === it.destinationCode && !planTours.includes(t.id)) : null;
  const editChips = ["Make it cheaper", firstTour && `Skip the ${short(firstTour.name)}`, extraTour && `Add ${short(extraTour.name)}`, "Show me other hotels", "Book it"].filter(Boolean);
  return (
    <div className="grid">
      <div className="card chat">
        <h3>Plan with TripPilot <span className="sp" /><span className="mode">{state.mode || ""}</span></h3>
        <div className="msgs" role="log" aria-live="polite">
          {state.messages.length === 0 && <div className="empty start">Tell me where, when, who and your budget. I'll ask for anything missing.
            <div className="chips">{starters.map((s) => <button key={s} className="chip" onClick={() => send(s)}>{s}</button>)}</div></div>}
          {state.messages.map((m, i) => <div key={i} className={"m " + (m.role === "user" ? "u" : "a")}>{m.content}</div>)}
          {last?.action === "pick_destination" && last.options?.length > 0 && !busy && <div className="dests">{last.options.map((o) => (
            <div key={o.code} className="dest pop"><div className="row"><b>{o.name}</b><span className="sp" /><span className={"pill" + (o.fits ? "" : " warn")}>{o.totalLabel}</span></div>
              <div className="mute" style={{ fontSize: 13, margin: "4px 0 8px" }}>{o.reason}</div>
              <button className="btn" onClick={() => send(`Let's do ${o.name}`)}>Plan {o.name}</button></div>))}</div>}
          {it?.choices?.length === 2 && last?.role === "assistant" && !last.action && !busy && <div className="dests">{it.choices.map((c) => {
            const on = c.key === (it.chosen || "A");
            return (<div key={c.key} className={"dest pop" + (on ? " on" : "")}><div className="row"><b>Option {c.key} · {c.label}</b><span className="sp" /><span className="pill">{inr(c.total)}</span></div>
              <div className="mute choice" style={{ fontSize: 13, margin: "4px 0 8px" }}><span><Icon k="hotel" size={15} />{c.hotel}</span><span><Icon k="flight" size={15} />{c.flight}, {c.tours.length} activit{c.tours.length === 1 ? "y" : "ies"}</span></div>
              <div className="row">{on ? <span className="pill">Shown on the right</span> : <button className="btn ghost sm" onClick={() => send(`Option ${c.key}`)}>See option {c.key}</button>}<span className="sp" /><button className="btn sm" onClick={() => send(`Book option ${c.key}`)}>Book option {c.key}</button></div></div>);
          })}</div>}
          {last?.action === "confirm_booking" && !busy && <div className="row"><button className="btn ok" onClick={confirm}>{last.changed ? `Accept ${inr(it?.total)} and book` : `Confirm and book ${inr(it?.total)}`}</button><button className="btn ghost" onClick={() => send("Not yet, let me change something")}>Not yet</button></div>}
          {busy && <Typing label={typeof busy === "string" ? `${busy} with suppliers` : "TripPilot is typing"} />}
          {err && <div className="m a" style={{ background: "var(--bad-l)" }}>{err}</div>}
          <div ref={end} />
        </div>
        {it && <div className="chips">{editChips.map((s) => <button key={s} className="chip" onClick={() => send(s)}>{s}</button>)}</div>}
        <form className="inrow" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. 4 nights in Singapore in May, family of 4…" />
          <button className="btn" disabled={busy}>Send</button></form>
      </div>
      <div className="card ticket">
        {!it ? <><div className="route ghost" aria-hidden="true"><div className="ends"><span>From</span><i><Icon k="flight" size={18} /></i><span>To</span></div></div><div className="empty start sm">Your day-by-day plan with live prices will appear here.</div></> : <>
          <div className="route"><div className="ends"><span>{it.origin}</span><i aria-hidden="true"><Icon k="flight" size={18} /></i><span>{it.destination}</span></div>
            <div className="meta">{it.choices && <span className="pill">Option {it.chosen || "A"}</span>}<span>{it.nights} nights</span><span>{it.adults + it.children} travellers</span></div></div>
          {opts && <Options opts={opts} busy={busy} onSwap={swap} onClose={() => setOpts(null)} />}
          <Items items={it.items} onCompare={(k) => openOptions(k)} />
          <div className="tot stub"><span>Total for everyone</span><span>{inr(it.total)}</span></div>
          <div className="row mute" style={{ marginTop: 6, fontSize: 13 }}><span>Budget {inr(it.budget)}</span><span className="sp" /><span style={{ color: it.overBudget ? "var(--bad)" : "var(--ok)", fontWeight: 600 }}>{it.overBudget ? `${inr(it.total - it.budget)} over` : `${inr(it.budget - it.total)} left`}</span></div>
          <div className="bar"><i style={{ width: Math.min(100, (it.total / it.budget) * 100) + "%", background: it.overBudget ? "var(--bad)" : "var(--blue)" }} /></div>
        </>}
      </div>
    </div>);
}

function Trips({ trips, setTrips, go }) {
  const [sel, setSel] = useState(0); const [q, setQ] = useState(""); const [chat, setChat] = useState([]); const [busy, setBusy] = useState(false);
  const trip = trips[sel] || trips[0];
  if (!trip) return <div className="card empty">No bookings yet. Plan a trip and book it first.<div style={{ marginTop: 12 }}><button className="btn" onClick={() => go("plan")}>Plan a trip</button></div></div>;
  const ask = async (question) => {
    if (!question.trim()) return; setBusy(true); setQ("");
    const c = [...chat, { role: "user", content: question }]; setChat(c);
    try { const r = await post("/api/ask", { trip, question }); setChat([...c, { role: "assistant", content: r.answer, action: r.action, choices: r.choices }]); }
    catch { setChat([...c, { role: "assistant", content: "Couldn't reach the assistant. Try again." }]); }
    setBusy(false);
  };
  const doCancel = async (action) => {
    setBusy(true);
    try {
      const updated = await post("/api/cancel", { trip, confirmation: action.itemConfirmation });
      setTrips(trips.map((t, i) => i === sel ? updated : t));
      setChat([...chat, { role: "assistant", content: `Done. Cancelled, and ${inr(action.refund)} goes back to the agency wallet.` }]);
    } catch { setChat([...chat, { role: "assistant", content: "The cancellation didn't go through, so nothing has changed. Try again in a moment." }]); }
    setBusy(false);
  };
  const voucher = async (item) => {
    try { const { downloadVoucher } = await import("../lib/voucher.js"); await downloadVoucher(trip, item); }
    catch { setChat([...chat, { role: "assistant", content: `I couldn't create the voucher for ${item.title} just now. Your booking is fine; try the button again.` }]); }
  };
  const doModify = async (action) => {
    setBusy(true);
    try {
      const r = await post("/api/modify", { trip, kind: action.kind, params: action.params });
      setTrips(trips.map((t, i) => i === sel ? r.trip : t));
      setChat([...chat, { role: "assistant", content: r.message }]);
    } catch { setChat([...chat, { role: "assistant", content: "The supplier didn't accept that change just now, so nothing has changed. Ask again and I'll re-quote it." }]); }
    setBusy(false);
  };
  const last = chat[chat.length - 1];
  return (
    <div className="grid">
      <div className="card">
        <h3>My trips <span className="sp" />{trips.length > 1 && <select value={trips[sel] ? sel : 0} onChange={(e) => { setSel(+e.target.value); setChat([]); }} aria-label="Trip">{trips.map((t, i) => <option key={t.id} value={i}>{t.traveller} · {t.destination} · {t.id}</option>)}</select>}</h3>
        <div className="row"><span className="pill">{trip.id}</span><b>{trip.traveller}</b><span className="mute">{trip.origin} → {trip.destination} · {trip.startDate}</span></div>
        <Items items={trip.items} showStatus onVoucher={voucher} />
        <h3 style={{ marginTop: 20 }}>Activity log</h3>
        <div className="tl">{trip.log.map((l, i) => <div key={i}><span className="mute" style={{ fontSize: 12 }}>{new Date(l.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span><br />{l.text}</div>)}</div>
      </div>
      <div className="card chat">
        <h3>Ask about this booking</h3>
        <div className="msgs" role="log" aria-live="polite">
          {chat.length === 0 && <div className="empty start">Ask anything about the trip, get vouchers, or change and cancel bookings.
            <div className="chips">{["What time is my pickup?", "Change hotel dates", "Add a tour on day 3", "Move my flight a day later", "Move my return flight a day later", `Cancel the ${(trip.items.find((i) => i.type === "tour" && i.status !== "Cancelled")?.title || "tour").split(/,| with| and /)[0]}`].map((s) => <button key={s} className="chip" onClick={() => ask(s)}>{s}</button>)}</div></div>}
          {chat.map((m, i) => <div key={i} className={"m " + (m.role === "user" ? "u" : "a")}>{m.content}</div>)}
          {last?.action?.type === "modify" && !busy && <div className="row"><button className="btn ok" onClick={() => doModify(last.action)}>{last.action.delta > 0 ? `Yes, change it (+${inr(last.action.delta)})` : "Yes, make the change"}</button><button className="btn ghost" onClick={() => setChat([...chat, { role: "assistant", content: "Okay, I've left the booking as it is." }])}>Keep as is</button></div>}
          {last?.choices?.length > 0 && !busy && <div className="chips">{last.choices.map((s) => <button key={s} className="chip" onClick={() => ask(s)}>{s}</button>)}</div>}
          {last?.action?.type === "cancel" && !busy && <div className="row"><button className="btn bad" onClick={() => doCancel(last.action)}>Yes, cancel it</button><button className="btn ghost" onClick={() => setChat([...chat, { role: "assistant", content: "Okay, I've left it as it is." }])}>Keep it</button></div>}
          {busy && <Typing label="Checking your booking" />}
        </div>
        <form className="inrow" onSubmit={(e) => { e.preventDefault(); ask(q); }}><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about your booking…" /><button className="btn" disabled={busy}>Ask</button></form>
      </div>
    </div>);
}

const EVENTS = [["delay", "Flight delayed"], ["cancel", "Flight cancelled"], ["missed", "Traveller missed the flight"], ["tour", "Tour cancelled by supplier"]];

const STATUS = { at_risk: ["At risk", "risk"], fixed: ["Fixed", "fixed"] };
const statusOf = (t) => STATUS[t.shield?.status] || ["On track", "track"];
const shortDate = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

// Split-flap characters, like an airport departures board. Each tile flips once when its text changes.
function Flaps({ text = "", late }) {
  return <span className={"flaps" + (late ? " late" : "")} aria-label={text}>{String(text).split("").map((ch, i) => <b key={i + ch} aria-hidden="true" style={{ animationDelay: i * 45 + "ms" }}>{ch === " " ? "\u00a0" : ch}</b>)}</span>;
}

function Dashboard({ trips, onOpen, onLoadDemo, busy, err, go }) {
  const [now, setNow] = useState(null);
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(t); }, []);
  const count = (s) => trips.filter((t) => statusOf(t)[1] === s).length;
  const order = { risk: 0, track: 1, fixed: 2 };
  const rows = trips.map((t, i) => ({ t, i })).sort((a, b) => order[statusOf(a.t)[1]] - order[statusOf(b.t)[1]] || a.t.startDate.localeCompare(b.t.startDate));
  return (
    <div className="card">
      <h3><Icon k="shield" />Trip Shield, all trips <span className="sp" />{now && <span className="live"><i />Live · last scan {now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>}</h3>
      <p className="mute" style={{ marginTop: 0 }}>Trip Shield watches every flight, transfer, hotel and tour on booked trips and plans the minimum-cost fix when something breaks. Nothing is sent to suppliers until you approve.</p>
      <div className="tiles">
        <div className="tile all"><b>{trips.length}</b><span>Trips watched</span></div>
        <div className="tile risk"><b>{count("risk")}</b><span>At risk</span></div>
        <div className="tile fixed"><b>{count("fixed")}</b><span>Fixed</span></div>
        <div className="tile track"><b>{count("track")}</b><span>On track</span></div>
      </div>
      {err && <div className="errbox">{err}</div>}
      {trips.length === 0 ? <div className="empty">No booked trips yet. Load three sample trips to see the agent view, or plan and book one.
        <div className="row" style={{ justifyContent: "center", marginTop: 12 }}><button className="btn" onClick={onLoadDemo} disabled={busy}>{busy ? "Loading…" : "Load demo data"}</button><button className="btn ghost" onClick={() => go("plan")}>Plan a trip</button></div></div> : <>
        <div className="trows">{rows.map(({ t, i }) => {
          const [label, cls] = statusOf(t);
          const fl = t.items.find((x) => x.type === "flight" && x.status !== "Cancelled");
          return (
            <div key={t.id} className={"trow pop " + cls} onClick={() => onOpen(i)} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onOpen(i)}>
              <div className="tmain"><div className="row" style={{ gap: 8 }}><b>{t.traveller}</b><span className={"st " + cls}>{label}</span></div>
                <div className="mute" style={{ fontSize: 13 }}>{t.origin} → {t.destination} · {shortDate(t.startDate)} · {t.nights} nights · {fl?.flightNo || ""} · {t.id}</div>
                <div style={{ fontSize: 13, marginTop: 3 }}>{t.shield?.status === "at_risk" ? `${t.shield.event}. ${t.shield.impacts ?? ""} booking${t.shield.impacts === 1 ? "" : "s"} at risk; fix plan ready (minimum cost ${inr(t.shield.minCost)}).` : t.shield?.status === "fixed" ? `${t.shield.event}. Fixed and approved${t.shield.extraCost ? `, extra cost ${inr(t.shield.extraCost)}` : " at no extra cost"}.` : "Flight on time, all suppliers confirmed."}</div></div>
              <button className={"btn sm" + (cls === "risk" ? " bad" : " ghost")} onClick={(e) => { e.stopPropagation(); onOpen(i); }}>{cls === "risk" ? "Review fixes" : "Open"}</button>
            </div>);
        })}</div>
        <div className="row" style={{ marginTop: 12 }}><span className="mute" style={{ fontSize: 13 }}>Demo trips are built with the real planner and Trip Shield rules.</span><span className="sp" /><button className="btn ghost sm" onClick={onLoadDemo} disabled={busy}>{busy ? "Loading…" : "Load demo data"}</button></div>
      </>}
    </div>);
}

function Shield({ trips, setTrips, go }) {
  const [open, setOpen] = useState(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const loadDemo = async () => {
    setBusy(true); setErr("");
    try { const r = await post("/api/demo", {}); setTrips([...r.trips, ...trips.filter((t) => !t.demo)]); setOpen(null); }
    catch { setErr("Couldn't load the demo trips just now. Try again."); }
    setBusy(false);
  };
  if (open === null || !trips[open]) return <Dashboard trips={trips} onOpen={setOpen} onLoadDemo={loadDemo} busy={busy} err={err} go={go} />;
  return <Console key={trips[open].id} trips={trips} setTrips={setTrips} go={go} sel={open} onBack={() => setOpen(null)} />;
}

function Console({ trips, setTrips, go, sel, onBack }) {
  const [kind, setKind] = useState("delay"); const [delay, setDelay] = useState(220); const [tourConf, setTourConf] = useState("");
  const [plan, setPlan] = useState(null); const [choices, setChoices] = useState({}); const [result, setResult] = useState(null); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const trip = trips[sel];
  const fl = trip.items.find((i) => i.type === "flight" && i.status !== "Cancelled");
  const tours = trip.items.filter((i) => i.type === "tour" && i.status !== "Cancelled");
  const reset = () => { setPlan(null); setResult(null); setErr(""); };
  const runPlan = async (event) => {
    setBusy(true); setErr(""); setResult(null);
    try {
      const p = await post("/api/shield/plan", { trip, event });
      setPlan(p); setChoices(Object.fromEntries(p.impacts.map((i) => [i.itemId, i.chosen])));
      // Until the agent approves, the trip shows as at risk on the dashboard.
      if (p.impacts.length) setTrips(trips.map((t, i) => i === sel ? { ...t, shield: { status: "at_risk", event: p.headline, at: new Date().toISOString(), pending: p.event, impacts: p.impacts.length, minCost: p.minCost } } : t));
    } catch { setErr("Couldn't build a fix plan just now. Nothing has been sent to suppliers. Try again."); }
    setBusy(false);
  };
  const simulate = () => runPlan(kind === "delay" ? { kind, delayMins: delay } : kind === "cancel" || kind === "missed" ? { kind } : { kind, tourConf: tourConf || tours.find((t) => t.day > 0)?.confirmation || tours[0]?.confirmation });
  // Picking another flight changes every knock-on fix, so re-plan around it.
  const pick = (imp, o) => {
    if (result || busy) return;
    if (imp.replans) { if (o.id !== choices[imp.itemId]) runPlan({ ...plan.event, flightChoice: o.id }); return; }
    setChoices({ ...choices, [imp.itemId]: o.id });
  };
  const approve = async () => {
    setBusy(true); setErr("");
    try { const r = await post("/api/shield/approve", { trip, event: plan.event, choices }); setResult(r); setTrips(trips.map((t, i) => i === sel ? r.trip : t)); }
    catch { setErr("Approval didn't go through, so nothing was sent to suppliers. Try again."); }
    setBusy(false);
  };
  const costOf = (imp, o) => (imp.replans ? o.seatCost : o.cost);
  const chosenCost = plan ? plan.impacts.reduce((s, imp) => { const o = imp.options.find((x) => x.id === choices[imp.itemId]); return s + (o ? costOf(imp, o) : 0); }, 0) : 0;
  const arrives = fl ? (fl.detail.match(/lands (\d\d:\d\d)/)?.[1] || "") : "";
  return (
    <div className="grid">
      <div className="card">
        <h3><button className="link" style={{ marginTop: 0, fontSize: 14 }} onClick={onBack}>← All trips</button><span className="sp" /><Icon k="shield" />Agent console</h3>
        {trip.shield?.status === "at_risk" && trip.shield.pending && !plan && <div className="alert pop"><b>{trip.shield.event}</b><span className="sp" /><button className="btn sm bad" disabled={busy} onClick={() => { setKind(trip.shield.pending.kind); runPlan(trip.shield.pending); }}>Review fix plan</button></div>}
        <div className="flightbar">
          <div><div className="lbl">Watching</div><Flaps text={fl?.flightNo || fl?.title.split(" → ")[0].split(" ").slice(-3, -1).join(" ")} /></div>
          <div className="who">{trip.origin} → {trip.destination}<br /><span>{trip.traveller}, {trip.id}</span></div><span className="sp" />
          <div className="arr"><div className="lbl">{plan?.flight?.cancelled ? "Cancelled, now" : plan?.flight?.missed ? "Missed, now" : plan?.flight?.switched ? "Switched, now" : plan?.flight ? "Now arrives" : "Arrives"}</div>
            {plan?.flight ? <div className="row" style={{ gap: 8, justifyContent: "flex-end" }}><s>{plan.flight.oldArr}</s><Flaps text={plan.flight.newArr} late /></div> : <Flaps text={arrives} />}</div></div>
        <div className="row" style={{ marginTop: 12 }}>
          <span className="mute">Demo control:</span>
          <select value={kind} onChange={(e) => { setKind(e.target.value); reset(); }} aria-label="Disruption type">{EVENTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          {kind === "delay" && <select value={delay} onChange={(e) => setDelay(+e.target.value)} aria-label="Delay">{[60, 120, 220, 300, 420, 600, 900, 1440].map((m) => <option key={m} value={m}>by {Math.floor(m / 60)}h{m % 60 ? ` ${m % 60}m` : ""}{m >= 360 ? " (long)" : ""}</option>)}</select>}
          {kind === "tour" && (tours.length ? <select value={tourConf || tours.find((t) => t.day > 0)?.confirmation || tours[0].confirmation} onChange={(e) => setTourConf(e.target.value)} aria-label="Tour">{tours.map((t) => <option key={t.confirmation} value={t.confirmation}>Day {t.day + 1}: {t.title.split(/,| with/)[0]}</option>)}</select> : <span className="mute">No tours on this trip</span>)}
          <button className="btn bad" onClick={simulate} disabled={busy || (kind === "tour" && !tours.length)}>Simulate</button></div>
        {err && <div className="errbox">{err}</div>}
        {plan && <>
          <p style={{ marginBottom: 0 }}><b>{plan.headline}. {plan.impacts.length} booking{plan.impacts.length === 1 ? "" : "s"} affected.</b> <span className="mute">The minimum-cost fix the supplier rules allow is picked for each. {plan.deadline}.</span></p>
          {plan.impacts.length === 0 && <div className="imp">Nothing breaks with this delay. The traveller just gets a heads-up.</div>}
          {plan.event.kind === "delay" && plan.event.delayMins >= 360 && <div className="mute" style={{ fontSize: 13, marginTop: 6 }}>Over 6 hours, the airline must offer another flight or a refund (DGCA rules), so earlier flights are listed too.</div>}
          {plan.impacts.map((imp) => (
            <div className="imp risk pop" key={imp.itemId}>
              <div className="row"><b>{imp.title}</b><span className="st Missed">{imp.status}</span><span className="sp" /><span className="mute" style={{ fontSize: 13 }}>was {imp.was} → {imp.now}</span></div>
              {imp.replans && <div className="mute" style={{ fontSize: 13, marginTop: 4 }}>Each option's cost includes the knock-on fixes it causes. Picking one re-plans the day.</div>}
              {imp.options.map((o) => (
                <div key={o.id} className={"opt " + (choices[imp.itemId] === o.id ? "on" : "")} onClick={() => pick(imp, o)}>
                  <input type="radio" readOnly checked={choices[imp.itemId] === o.id} aria-label={o.label} />
                  <div>{o.label}{o.id === imp.options[0].id && <span className="pill" style={{ marginLeft: 6 }}>Minimum cost</span>}<br /><small>{o.channel} · {o.detail}</small></div>
                  <span className="cost">{imp.replans ? <>{o.cost ? inr(o.cost) : "No extra cost"}<br /><small className="mute" style={{ fontWeight: 400 }}>seat {inr(o.seatCost)} + fixes {inr(o.groundCost)}</small></> : o.cost ? inr(o.cost) : "No extra cost"}</span></div>))}
            </div>))}
          <div className="tot"><span>Extra cost of this plan</span><span>{inr(chosenCost)} <small className="mute">(worst case {inr(plan.worstCost)})</small></span></div>
          {!result && <button className="btn ok" style={{ width: "100%", marginTop: 10, padding: 14 }} onClick={approve} disabled={busy}>{busy ? "Working…" : "Approve all fixes"}</button>}
        </>}
      </div>
      <div className="card">
        <h3>What happens after approval</h3>
        {!result ? <div className="empty">{plan ? "Review the plan, change any option, then approve. Nothing is sent before you approve." : "Pick a disruption and press Simulate to see Trip Shield plan the fixes."}</div> : <>
          <div className="tl">{result.steps.map((s, i) => <div key={i} className="pop"><b>{s.item}</b><br />{s.action} · <span className="mute">{s.channel} · {s.state}{s.cost ? ` · ${inr(s.cost)}` : ""}</span></div>)}
            <div className="pop"><b>Traveller</b><br />WhatsApp sent</div></div>
          <div className="wa pop">{result.travellerMsg}</div>
          <p className="mute">Suppliers that don't confirm within 30 minutes go to the TBO ops desk automatically.</p>
          <button className="btn ghost" onClick={() => go("trips")}>See the updated trip</button>
        </>}
      </div>
    </div>);
}

export default function Home() {
  const [tab, setTab] = useState("plan"); const [ready, setReady] = useState(false);
  const [state, setStateRaw] = useState({ messages: [], prefs: {}, itinerary: null });
  const [trips, setTripsRaw] = useState([]);
  useEffect(() => { setStateRaw(load("tp_state", { messages: [], prefs: {}, itinerary: null })); setTripsRaw(load("tp_trips", [])); setReady(true); }, []);
  const setState = (s) => { setStateRaw(s); save("tp_state", s); };
  const setTrips = (t) => { setTripsRaw(t); save("tp_trips", t); };
  const reset = () => { setState({ messages: [], prefs: {}, itinerary: null }); setTrips([]); setTab("plan"); };
  return (<>
    <div className="top"><div className="topin">
      <div className="brand"><span className="mark"><Icon k="flight" size={18} /></span>TripPilot <small>with Trip Shield, for TBO agents</small></div>
      <div className="tabs">{[["plan", "Plan & book"], ["trips", "My trips"], ["shield", "Trip Shield"]].map(([k, l]) => <button key={k} className={"tab " + (tab === k ? "on" : "")} onClick={() => setTab(k)}>{l}{k !== "plan" && trips.length ? ` (${trips.length})` : ""}</button>)}
        <button className="tab" onClick={reset} title="Clear demo data">↺</button></div>
    </div></div>
    <div className="wrap">{!ready ? <div className="empty">Loading…</div> :
      tab === "plan" ? <Plan state={state} setState={setState} onBooked={(t) => { setTrips([t, ...trips]); setState({ messages: [], prefs: {}, itinerary: null }); setTab("trips"); }} /> :
      tab === "trips" ? <Trips trips={trips} setTrips={setTrips} go={setTab} /> : <Shield trips={trips} setTrips={setTrips} go={setTab} />}</div>
  </>);
}

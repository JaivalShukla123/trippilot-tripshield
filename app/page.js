"use client";
import { useEffect, useRef, useState } from "react";
import { TOURS, ORIGINS, CITIES, DEST_INFO } from "../lib/data.js";
import { PHOTOS } from "../lib/photos.js";

// Filled icons on a 24px grid (Material Icons, Apache 2.0). Each kind has its own colour and a light tint behind it.
const PATHS = {
  flight: "M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z",
  hotel: "M7 13c1.66 0 3-1.34 3-3S8.66 7 7 7s-3 1.34-3 3 1.34 3 3 3zm12-6h-8v7H3V5H1v15h2v-3h18v3h2v-9c0-2.21-1.79-4-4-4z",
  transfer: "M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.5 16c-.83 0-1.5-.67-1.5-1.5S5.67 13 6.5 13s1.5.67 1.5 1.5S7.33 16 6.5 16zm11 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z",
  tour: "M20 12c0-1.1.9-2 2-2V6c0-1.1-.9-2-2-2H4c-1.1 0-1.99.9-1.99 2v4c1.1 0 1.99.9 1.99 2s-.89 2-2 2v4c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2v-4c-1.1 0-2-.9-2-2zm-4.42 4.8L12 14.5l-3.58 2.3 1.08-4.12-3.29-2.69 4.24-.25L12 5.8l1.54 3.95 4.24.25-3.29 2.69 1.09 4.11z",
  shield: "M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z",
  bag: "M20 6h-4V4c0-1.11-.89-2-2-2h-4c-1.11 0-2 .89-2 2v2H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-6 0h-4V4h4v2z",
  spark: "M19 9l1.25-2.75L23 5l-2.75-1.25L19 1l-1.25 2.75L15 5l2.75 1.25L19 9zm-7.5.5L9 4 6.5 9.5 1 12l5.5 2.5L9 20l2.5-5.5L17 12l-5.5-2.5zM19 15l-1.25 2.75L15 19l2.75 1.25L19 23l1.25-2.75L23 19l-2.75-1.25L19 15z",
  map: "M20.5 3l-.16.03L15 5.1 9 3 3.36 4.9c-.21.07-.36.25-.36.48V20.5c0 .28.22.5.5.5l.16-.03L9 18.9l6 2.1 5.64-1.9c.21-.07.36-.25.36-.48V3.5c0-.28-.22-.5-.5-.5zM15 19l-6-2.11V5l6 2.11V19z",
  chat: "M20 2H4c-1.1 0-1.99.9-1.99 2L2 22l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM6 9h12v2H6V9zm8 5H6v-2h8v2zm4-6H6V6h12v2z",
  log: "M18 17H6v-2h12v2zm0-4H6v-2h12v2zm0-4H6V7h12v2zM3 22l1.5-1.5L6 22l1.5-1.5L9 22l1.5-1.5L12 22l1.5-1.5L15 22l1.5-1.5L18 22l1.5-1.5L21 22V2l-1.5 1.5L18 2l-1.5 1.5L15 2l-1.5 1.5L12 2l-1.5 1.5L9 2 7.5 3.5 6 2 4.5 3.5 3 2v20z",
  send: "M2.01 21L23 12 2.01 3 2 10l15 2-15 2z",
  sun: "M6.76 4.84l-1.8-1.79-1.41 1.41 1.79 1.79 1.42-1.41zM4 10.5H1v2h3v-2zm9-9.95h-2V3.5h2V.55zm7.45 3.91l-1.41-1.41-1.79 1.79 1.41 1.41 1.79-1.79zm-3.21 13.7l1.79 1.8 1.41-1.41-1.8-1.79-1.4 1.4zM20 10.5v2h3v-2h-3zm-8-5c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6-2.69-6-6-6zm-1 16.95h2V19.5h-2v2.95zm-7.45-3.91l1.41 1.41 1.79-1.8-1.41-1.41-1.79 1.8z",
  city: "M15 11V5l-3-3-3 3v2H3v14h18V11h-6zm-8 8H5v-2h2v2zm0-4H5v-2h2v2zm0-4H5V9h2v2zm6 8h-2v-2h2v2zm0-4h-2v-2h2v2zm0-4h-2V9h2v2zm0-4h-2V5h2v2zm6 12h-2v-2h2v2zm0-4h-2v-2h2v2z",
  people: "M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z",
  heart: "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z",
  beach: "M13.127 14.56l1.43-1.43 6.44 6.443L19.57 21zm4.293-5.73l2.86-2.86c-3.95-3.95-10.35-3.96-14.3-.02 3.93-1.3 8.31-.25 11.44 2.88zM5.95 5.98c-3.94 3.95-3.930 10.35.02 14.3l2.86-2.86C5.7 14.29 4.65 9.91 5.950 5.98zm.02-.02l-.01.01c-.38 3.01 1.17 6.88 4.3 10.02l5.73-5.73c-3.13-3.13-7.01-4.68-10.02-4.3z",
  wallet: "M21 18v1c0 1.1-.9 2-2 2H5c-1.11 0-2-.9-2-2V5c0-1.1.89-2 2-2h14c1.1 0 2 .9 2 2v1h-9c-1.11 0-2 .9-2 2v8c0 1.1.89 2 2 2h9zm-9-2h10V8H12v8zm4-2.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z",
  minus: "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm5 11H7v-2h10v2z",
  plus: "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm5 11h-4v4h-2v-4H7v-2h4V7h2v4h4v2z",
  check: "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z",
  clock: "M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z",
  calendar: "M17 12h-5v5h5v-5zM16 1v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2h-1V1h-2zm3 18H5V8h14v11z",
  cancel: "M12 2C6.47 2 2 6.47 2 12s4.47 10 10 10 10-4.47 10-10S17.53 2 12 2zm5 13.59L15.59 17 12 13.41 8.41 17 7 15.59 10.59 12 7 8.41 8.41 7 12 10.59 15.59 7 17 8.41 13.41 12 17 15.59z",
  warn: "M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z",
  download: "M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z",
  moon: "M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9 9-4.03 9-9c0-.46-.04-.92-.1-1.36-.98 1.37-2.58 2.26-4.4 2.26-2.98 0-5.4-2.42-5.4-5.4 0-1.81.89-3.42 2.26-4.4-.44-.06-.9-.1-1.36-.1z",
  swap: "M9.01 14H2v2h7.01v3L13 15l-3.99-4v3zm5.98-1v-3H22V8h-7.01V5L11 9l3.99 4z",
  reset: "M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z",
};
// [icon colour, tint behind it]
const TONE = {
  flight: ["#0a7cff", "#e3f0ff"], hotel: ["#7b5cff", "#eee9ff"], transfer: ["#ff7a00", "#fff0e0"], tour: ["#f0457a", "#ffe6ee"],
  shield: ["#0a7cff", "#e3f0ff"], bag: ["#c2671a", "#fdeedd"], spark: ["#7b5cff", "#eee9ff"], map: ["#12a36b", "#ddf6ea"],
  chat: ["#0a7cff", "#e3f0ff"], log: ["#5b6b82", "#eef1f6"], send: ["#12a36b", "#ddf6ea"], sun: ["#ff9f00", "#fff3d6"],
  city: ["#0a7cff", "#e3f0ff"], people: ["#f0457a", "#ffe6ee"], heart: ["#e5484d", "#ffe5e6"], beach: ["#00a8b5", "#dcf6f7"],
  wallet: ["#12a36b", "#ddf6ea"], minus: ["#e5484d", "#ffe5e6"], plus: ["#12a36b", "#ddf6ea"], check: ["#12a36b", "#ddf6ea"],
  clock: ["#ff7a00", "#fff0e0"], calendar: ["#7b5cff", "#eee9ff"], cancel: ["#e5484d", "#ffe5e6"], warn: ["#e5484d", "#ffe5e6"],
  download: ["#0a7cff", "#e3f0ff"], moon: ["#5a4fcf", "#ebe9ff"], swap: ["#c76a00", "#fff1dc"], reset: ["#5b6b82", "#eef1f6"],
};
const Icon = ({ k, size = 20, c }) => <svg width={size} height={size} viewBox="0 0 24 24" fill={c || TONE[k]?.[0] || "currentColor"} aria-hidden="true"><path d={PATHS[k]} /></svg>;
const Tile = ({ k, size = 20, cls = "ico" }) => <span className={cls} style={{ background: TONE[k]?.[1] }}><Icon k={k} size={size} /></span>;
// Picks an icon for a suggested reply from its words.
const chipIcon = (s) => /cheaper/i.test(s) ? "wallet" : /^skip|^cancel/i.test(s) ? "minus" : /^add/i.test(s) ? "plus" : /hotel/i.test(s) ? "hotel" : /^book|^yes/i.test(s) ? "check" : /flight/i.test(s) ? "flight" : /pickup|time/i.test(s) ? "clock" : /tour|activit/i.test(s) ? "tour" : /date|day/i.test(s) ? "calendar" : "chat";
// Photos come from Wikimedia Commons (lib/photos.js, credits on /credits). A photo that fails to load just hides itself.
const CODE = { Dubai: "DXB", Singapore: "SIN", Bali: "DPS", Goa: "GOI" };
const AIR = { EK: "FL-EK", "6E": "FL-6E", AI: "FL-AI", IX: "FL-AI", SQ: "FL-SQ", TR: "FL-TR" };
const photoOf = (i) => i.type === "flight" ? AIR[(i.flightNo || i.title).match(/\b(EK|6E|AI|IX|SQ|TR)\b/)?.[1]] || "FL-EK" : i.refId;
const Photo = ({ k, cls = "thumb", alt = "" }) => PHOTOS[k] ? <img className={cls} src={PHOTOS[k][0]} referrerPolicy="no-referrer" alt={alt} loading="lazy" onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} /> : null;
// Itinerary thumbnail. If the photo can't load, a tinted tile with the item's icon takes its place.
function Thumb({ item }) {
  const [gone, setGone] = useState(false); const k = photoOf(item); const img = useRef(null);
  // An image can fail before React attaches onError, so check once on mount too.
  useEffect(() => { setGone(!!img.current?.complete && img.current.naturalWidth === 0); }, [k]);
  if (item.type === "transfer") return <Ride item={item} />;
  if (gone || !PHOTOS[k]) return <span className="thumb blank" style={{ background: TONE[item.type]?.[1] }}><Icon k={item.type} size={26} /></span>;
  return <img ref={img} className="thumb" src={PHOTOS[k][0]} referrerPolicy="no-referrer" alt="" loading="lazy" onError={() => setGone(true)} />;
}
// Airport transfers get a drawn car: a sedan or a van, whichever is booked, heading to the hotel or to the airport.
const BODY = {
  sedan: { d: "M12 61V51q0-5 6-6l14-2.500q8-11.500 17-11.500h17q8 0 15 10.500l13 2.500q9 2 9 9v8q0 2-2 2H14q-2 0-2-2z", glass: ["M37.500 42.500q5.500-7 11.500-7h7.500v7z", "M60 35.500h6q5.500 0 10 7H60z"], line: "M58.200 36v23" },
  van: { d: "M11 61V34q0-8 8-8h53q6 0 10 5l9.500 12 9.500 2.500q5 1.500 5 7V61q0 2-2 2H13q-2 0-2-2z", glass: ["M17 31.500h15.500v11H17z", "M36 31.500h16v11H36z", "M55.500 31.500H71q3.500 0 5.500 2.700l6.300 8.300H55.500z"], line: "M53.800 32v27M34.200 32v27" },
};
function Ride({ item }) {
  const back = /to airport/i.test(item.title) && !/airport to/i.test(item.title);
  const b = BODY[/VAN/.test(item.refId) ? "van" : "sedan"];
  const wheel = (x) => <g><circle cx={x} cy="63" r="9" fill="#242a38" /><circle cx={x} cy="63" r="4.500" fill="#e9edf4" /><circle cx={x} cy="63" r="1.600" fill="#8a93a6" /></g>;
  return <svg className="thumb ride" viewBox="0 0 114 84" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="114" height="84" fill="#fff0e0" />
    {back ? <g fill="#ffd3a3"><path d="M0 66V52h26V40h7v26z" /><path d="M24 33h11l-2 7h-7z" /><g transform="translate(82 3) rotate(55) scale(.85)"><path fill="#ffb266" d={PATHS.flight} /></g></g>
      : <g fill="#ffd9b0"><path d="M4 66V30h15v36zM22 66V18h17v48zM78 66V24h14v42zM95 66V36h15v30z" /></g>}
    <rect y="66" width="114" height="18" fill="#cfd6e2" /><path d="M6 76h14M32 76h14M58 76h14M84 76h14" stroke="#fff" strokeWidth="2.500" strokeLinecap="round" />
    <ellipse cx="58" cy="71.500" rx="48" ry="2.500" fill="#1b1f2a" opacity=".18" />
    <path d={b.d} fill="#ff7a00" /><path d="M12 55h95v6q0 2-2 2H14q-2 0-2-2z" fill="#d95f00" />
    {b.glass.map((g) => <path key={g} d={g} fill="#dff0ff" />)}<path d={b.line} stroke="#d95f00" strokeWidth="1.200" fill="none" />
    <rect x="61.500" y="47" width="6" height="1.800" rx=".9" fill="#ffe2c4" /><path d="M99 48q5 1 6 5h-6z" fill="#fff6c9" /><rect x="11" y="48" width="4" height="5" rx="1.500" fill="#e5484d" />
    {wheel(32)}{wheel(86)}
  </svg>;
}
const destCode = (t) => t.destinationCode || CODE[t.destination];
// A small drawn route map: origin pin, curved dashed path, plane, destination pin.
function RouteMap({ from, to, late }) {
  return <svg className="rmap" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="160" height="90" rx="12" fill="#eaf3ff" />
    <path d="M-5 70 Q30 52 52 64 T110 58 T170 40 V95 H-5Z" fill="#dcebd8" opacity=".9" /><path d="M20 -5 Q40 18 72 14 T130 22 L170 8 V-5Z" fill="#dcebd8" opacity=".7" />
    <path d="M28 64 Q80 6 132 34" fill="none" stroke={late ? "#e5484d" : "#0a7cff"} strokeWidth="2.5" strokeDasharray="5 5" strokeLinecap="round" />
    <circle cx="28" cy="64" r="6" fill="#fff" stroke="#0a7cff" strokeWidth="3" /><circle cx="132" cy="34" r="7" fill={late ? "#e5484d" : "#0a7cff"} /><circle cx="132" cy="34" r="2.5" fill="#fff" />
    <g transform="translate(80 27) rotate(70) scale(.75) translate(-12 -12)"><path fill={late ? "#e5484d" : "#0a7cff"} d={PATHS.flight} /></g>
    <text x="28" y="82" textAnchor="middle" fontSize="10" fontWeight="700" fill="#1b1f2a">{from}</text><text x="132" y="54" textAnchor="middle" fontSize="10" fontWeight="700" fill="#1b1f2a">{to}</text>
  </svg>;
}
// Analog clock showing the new arrival time, with the delay drawn as a red arc from the old time.
function Clock({ from, to }) {
  const ang = (t) => { const [h, m] = (t || "0:0").split(":").map(Number); return ((h % 12) + m / 60) * 30; };
  const pt = (a, rad) => [50 + rad * Math.sin(a * Math.PI / 180), 50 - rad * Math.cos(a * Math.PI / 180)];
  const a0 = ang(from), a1 = ang(to); const sweep = ((a1 - a0) + 360) % 360; const [x0, y0] = pt(a0, 42), [x1, y1] = pt(a1, 42);
  const [hx, hy] = pt(a1, 24); const mm = +(to || "0:0").split(":")[1]; const [mx, my] = pt(mm * 6, 34);
  return <svg className="clock" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="47" fill="#fff" stroke="#ffd2d2" strokeWidth="3" />
    {Array.from({ length: 12 }, (_, n) => { const [a, b] = pt(n * 30, 40), [c, d] = pt(n * 30, 44); return <line key={n} x1={a} y1={b} x2={c} y2={d} stroke="#9aa3b5" strokeWidth={n % 3 ? 1.5 : 3} />; })}
    {from && <path d={`M${x0} ${y0} A42 42 0 ${sweep > 180 ? 1 : 0} 1 ${x1} ${y1}`} fill="none" stroke="#e5484d" strokeWidth="6" strokeLinecap="round" opacity=".85" />}
    <line x1="50" y1="50" x2={hx} y2={hy} stroke="#1b1f2a" strokeWidth="4" strokeLinecap="round" /><line x1="50" y1="50" x2={mx} y2={my} stroke="#1b1f2a" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="50" cy="50" r="4" fill="#e5484d" />
  </svg>;
}
const Chip = ({ s, onClick }) => <button className="chip" onClick={onClick}><Icon k={chipIcon(s)} size={16} />{s}</button>;
const dayDate = (iso) => { const d = new Date(iso + "T00:00:00Z"); return isNaN(d) ? iso : d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }); };
const inr = (n) => "₹" + Math.round(n || 0).toLocaleString("en-IN");
const post = async (url, body) => { const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); if (!r.ok) { const e = await r.json().catch(() => ({})); throw Object.assign(new Error("Request failed"), { say: e.message || (/ /.test(e.error || "") ? e.error : "") }); } return r.json(); };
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

// Hotels list a "check-in from" time that can be before the pickup lands you there; show the check-in after the ride.
const inOrder = (day) => {
  const h = day.findIndex((i) => i.type === "hotel"), r = day.findIndex((i) => i.type === "transfer");
  if (h < 0 || r < h || !/arriv|pickup moved|waiting/i.test(day[r].detail)) return day;
  const out = day.filter((_, n) => n !== h); out.splice(r, 0, day[h]); return out;
};

function Items({ items, showStatus, onCompare, onVoucher }) {
  const days = [...new Set(items.map((i) => i.day))].sort((a, b) => a - b);
  return days.map((d) => (
    <div className="day" key={d}><h4><span>Day {d + 1}</span>{dayDate(items.find((i) => i.day === d).date)}</h4>
      {inOrder(items.filter((i) => i.day === d)).map((i, k) => (
        <div className={"item " + i.type} key={k} style={i.status === "Cancelled" ? { opacity: .5 } : null}>
          <Tile k={i.type} />
          <div className="card2"><div className="body"><div className="t"><span className="time">{i.type === "hotel" ? `from ${i.time}` : i.time}</span>{i.title}{showStatus && i.status && <span className={"st " + i.status.split(" ")[0]}>{i.status}</span>}</div>
            <div className="d">{i.detail}{i.confirmation ? ` · Ref ${i.confirmation}` : ""}</div>
            {onCompare && (i.type === "hotel" || i.type === "flight") && <button className="link" onClick={() => onCompare(i.type)}>Compare {i.type === "hotel" ? "hotels" : "flights"}</button>}
            {onVoucher && i.confirmation && i.status !== "Cancelled" && <button className="link" onClick={() => onVoucher(i)}><Icon k="download" size={15} />Download voucher</button>}</div>
          <div className="c">{i.was !== undefined && i.was !== i.cost && <s className="mute" style={{ fontWeight: 400, marginRight: 6 }}>{inr(i.was)}</s>}{inr(i.cost)}</div>
          <Thumb item={i} /></div>
        </div>))}
    </div>));
}

// Trip setup sheet: opened from a destination tile. Nothing is sent until "Plan this trip" is pressed,
// and then it goes to the agent as an ordinary message, so prices and checks stay in code.
const DESTS = [["DXB", "Dubai"], ["SIN", "Singapore"], ["DPS", "Bali"], ["GOI", "Goa"], ["", "Suggest for me"]];
const LIKES = [["food", "Food", "heart"], ["adventure", "Adventure", "sun"], ["beach", "Beaches", "beach"], ["shopping", "Shopping", "bag"], ["culture", "Culture", "city"], ["luxury", "Luxury", "spark"], ["romantic", "Honeymoon", "heart"]];
const BUDGETS = [50000, 100000, 200000, 300000, 500000];
const isoIn = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10); };
const longDate = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const lakh = (n) => n >= 100000 ? `₹${+(n / 100000).toFixed(2)}L` : `₹${Math.round(n / 1000)}k`;
function Stepper({ label, value, set, min, max, hint }) {
  return <div className="stepper"><div><b>{label}</b>{hint && <small>{hint}</small>}</div>
    <div className="steps"><button type="button" onClick={() => set(Math.max(min, value - 1))} disabled={value <= min} aria-label={`Fewer ${label.toLowerCase()}`}>−</button><span aria-live="polite">{value}</span><button type="button" onClick={() => set(Math.min(max, value + 1))} disabled={value >= max} aria-label={`More ${label.toLowerCase()}`}>+</button></div></div>;
}
function TripSetup({ dest: start, onClose, onPlan }) {
  const [dest, setDest] = useState(start); const [from, setFrom] = useState("BOM"); const [date, setDate] = useState(isoIn(45));
  const [nights, setNights] = useState(Math.max(4, DEST_INFO[start]?.minNights || 0)); const [adults, setAdults] = useState(2); const [kids, setKids] = useState(0);
  const [budget, setBudget] = useState(200000); const [likes, setLikes] = useState([]);
  useEffect(() => { const k = (e) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const name = DESTS.find(([c]) => c === dest)?.[1];
  const dated = /^20\d\d-\d\d-\d\d$/.test(date); // empty while the date is being cleared or typed
  const ok = dated && date >= isoIn(1) && date <= isoIn(540) && budget >= 10000;
  const people = `${adults} adult${adults === 1 ? "" : "s"}${kids ? ` and ${kids} ${kids === 1 ? "child" : "children"}` : ""}`;
  const msg = `${dest ? `${nights} nights in ${name}` : `Somewhere warm for ${nights} nights`} from ${CITIES[from].name}, starting ${longDate(date)}, ${people}, up to ₹${budget.toLocaleString("en-IN")}.${likes.length ? ` We like ${likes.join(" and ")}.` : ""}`;
  return (
    <div className="sheetbg" onClick={onClose}><div className="sheet pop" role="dialog" aria-modal="true" aria-label="Set up your trip" onClick={(e) => e.stopPropagation()}>
      <div className="sheethead"><Photo k={dest || "TO-NPD"} cls="sheetphoto" /><div className="sheettitle"><small>Set up your trip</small><b>{dest ? name : "Somewhere warm"}</b>{dest && <span>{DEST_INFO[dest]?.blurb}</span>}</div><button className="x sheetx" onClick={onClose} aria-label="Close">×</button></div>
      <div className="sheetbody">
        <div className="field"><label>Destination</label><div className="seg">{DESTS.map(([c, l]) => <button type="button" key={l} className={c === dest ? "on" : ""} onClick={() => setDest(c)}>{l}</button>)}</div></div>
        <div className="two">
          <div className="field"><label htmlFor="ts-from">Flying from</label><select id="ts-from" value={from} onChange={(e) => setFrom(e.target.value)}>{ORIGINS.map((c) => <option key={c} value={c}>{CITIES[c].name}</option>)}</select></div>
          <div className="field"><label htmlFor="ts-date">Start date</label><input id="ts-date" type="date" value={date} min={isoIn(1)} max={isoIn(540)} onChange={(e) => setDate(e.target.value)} /></div>
        </div>
        <div className="field box"><Stepper label="Nights" value={nights} set={setNights} min={1} max={30} hint={dated ? `Back ${longDate(new Date(Date.parse(date + "T00:00:00Z") + nights * 864e5).toISOString().slice(0, 10))}` : "Pick a start date"} />
          <Stepper label="Adults" value={adults} set={setAdults} min={1} max={9} hint="12 years and over" />
          <Stepper label="Children" value={kids} set={setKids} min={0} max={6} hint="Under 12" /></div>
        <div className="field"><label htmlFor="ts-budget">Total budget for everyone</label>
          <div className="money"><span>₹</span><input id="ts-budget" inputMode="numeric" value={budget ? budget.toLocaleString("en-IN") : ""} onChange={(e) => setBudget(+e.target.value.replace(/\D/g, "") || 0)} /></div>
          <div className="seg small">{BUDGETS.map((b) => <button type="button" key={b} className={b === budget ? "on" : ""} onClick={() => setBudget(b)}>{lakh(b)}</button>)}</div></div>
        <div className="field"><label>What do you enjoy? <small>Optional</small></label><div className="chips">{LIKES.map(([k, l, ic]) => { const on = likes.includes(k); return <button type="button" key={k} className={"chip" + (on ? " on" : "")} aria-pressed={on} onClick={() => setLikes(on ? likes.filter((x) => x !== k) : [...likes, k])}><Icon k={ic} size={16} />{l}</button>; })}</div></div>
      </div>
      <div className="sheetfoot"><div className="sum"><b>{dest ? name : "Destination ideas"}, {nights} night{nights === 1 ? "" : "s"}</b><span>{people}, from {CITIES[from].name}, {lakh(budget)} budget</span></div>
        <button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn" disabled={!ok} onClick={() => onPlan(msg)}>{dest ? "Plan this trip" : "Suggest places"}</button></div>
    </div></div>);
}

function Plan({ state, setState, onBooked }) {
  const [text, setText] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [opts, setOpts] = useState(null); const [setup, setSetup] = useState(null); const [lead, setLead] = useState("");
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
    } catch (e) {
      setState({ ...base, messages: [...base.messages, { role: "assistant", content: e.say || "I couldn't reach the suppliers to re-check prices, so I haven't booked anything. Try \"book it\" again in a moment." }] });
    }
    setBusy(false);
  };
  const confirm = async () => {
    setBusy(true);
    try { const trip = await post("/api/book", { itinerary: state.itinerary, traveller: lead.trim().slice(0, 60) || (state.prefs.children ? "Family booking" : "Guest booking") }); onBooked(trip); }
    catch { setErr("Booking failed. Nothing was charged."); }
    setBusy(false);
  };
  const it = state.itinerary; const last = state.messages[state.messages.length - 1];
  const short = (n) => n.split(/,| with| and /)[0];
  const planTours = it ? it.items.filter((i) => i.type === "tour").map((i) => i.refId) : [];
  const firstTour = TOURS.find((t) => t.id === planTours[0]);
  const extraTour = it ? TOURS.find((t) => t.city === it.destinationCode && !planTours.includes(t.id)) : null;
  const editChips = ["Make it cheaper", firstTour && `Skip the ${short(firstTour.name)}`, extraTour && `Add ${short(extraTour.name)}`, "Show me other hotels", "Book it"].filter(Boolean);
  return (
    <div className="grid">
      {setup && <TripSetup dest={setup.dest} onClose={() => setSetup(null)} onPlan={(m) => { setSetup(null); send(m); }} />}
      <div className="card chat">
        <h3><Tile k="spark" cls="hico" />Plan with TripPilot <span className="sp" /><span className="mode">{state.mode || ""}</span></h3>
        <div className="msgs" role="log" aria-live="polite">
          {state.messages.length === 0 && <div className="empty start">Tell me where, when, who and your budget. I'll ask for anything missing.
            <div className="starters">{[["", "TO-NPD", "Somewhere warm", "Let TripPilot suggest places"], ...DESTS.slice(0, 4).map(([c, l]) => [c, c, l, DEST_INFO[c]?.blurb])].map(([code, img, name, sub]) => <button key={name} className="starter" onClick={() => setSetup({ dest: code })}><span className="sph"><Photo k={img} cls="sphoto" /><b>{name}</b></span><span className="stxt">{sub}</span></button>)}</div>
            <div className="mute" style={{ fontSize: 13, fontWeight: 400, marginTop: 12 }}>Pick a place to choose dates, travellers and budget, or type your request below.</div></div>}
          {state.messages.map((m, i) => <div key={i} className={"m " + (m.role === "user" ? "u" : "a")}>{m.content}</div>)}
          {last?.action === "pick_destination" && last.options?.length > 0 && !busy && <div className="dests">{last.options.map((o) => (
            <div key={o.code} className="dest pop"><div className="row"><Tile k="beach" size={18} cls="dico" /><b>{o.name}</b><span className="sp" /><span className={"pill" + (o.fits ? "" : " warn")}>{o.totalLabel}</span></div>
              <div className="mute" style={{ fontSize: 13, margin: "4px 0 8px" }}>{o.reason}</div>
              <button className="btn" onClick={() => send(`Let's do ${o.name}`)}>Plan {o.name}</button></div>))}</div>}
          {it?.choices?.length === 2 && last?.role === "assistant" && !last.action && !busy && <div className="dests">{it.choices.map((c) => {
            const on = c.key === (it.chosen || "A");
            return (<div key={c.key} className={"dest pop" + (on ? " on" : "")}><div className="row"><Tile k={c.key === "A" ? "spark" : "wallet"} size={18} cls="dico" /><b>Option {c.key} · {c.label}</b><span className="sp" /><span className="pill">{inr(c.total)}</span></div>
              <div className="mute choice" style={{ fontSize: 13, margin: "4px 0 8px" }}><span><Icon k="hotel" size={15} />{c.hotel}</span><span><Icon k="flight" size={15} />{c.flight}, {c.tours.length} activit{c.tours.length === 1 ? "y" : "ies"}</span></div>
              <div className="row">{on ? <span className="pill">Shown in the itinerary</span> : <button className="btn ghost sm" onClick={() => send(`Option ${c.key}`)}>See option {c.key}</button>}<span className="sp" /><button className="btn sm" onClick={() => send(`Book option ${c.key}`)}>Book option {c.key}</button></div></div>);
          })}</div>}
          {last?.action === "confirm_booking" && !busy && <input className="lead" value={lead} onChange={(e) => setLead(e.target.value)} placeholder="Lead traveller name" aria-label="Lead traveller name" maxLength={60} onKeyDown={(e) => e.key === "Enter" && confirm()} />}
          {last?.action === "confirm_booking" && !busy && <div className="row"><button className="btn ok" onClick={confirm}>{last.changed ? `Accept ${inr(it?.total)} and book` : `Confirm and book ${inr(it?.total)}`}</button><button className="btn ghost" onClick={() => send("Not yet, let me change something")}>Not yet</button></div>}
          {busy && <Typing label={typeof busy === "string" ? `${busy} with suppliers` : "TripPilot is typing"} />}
          {err && <div className="m a" style={{ background: "var(--bad-l)" }}>{err}</div>}
          <div ref={end} />
        </div>
        {it && <div className="chips">{editChips.map((s) => <Chip key={s} s={s} onClick={() => send(s)} />)}</div>}
        <form className="inrow" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. 4 nights in Singapore in May, family of 4…" />
          <button className="btn" disabled={busy}>Send</button></form>
      </div>
      <div className="card ticket">
        {!it ? <div className="hero"><div className="collage"><Photo k="DXB" cls="c1" /><Photo k="DPS" cls="c2" /><Photo k="SIN" cls="c3" /><Photo k="GOI" cls="c4" /></div>
          <div className="herotxt"><b>Where will TripPilot take you?</b><span>Tell me a destination, dates, who's travelling and a budget. Your day-by-day plan with live prices appears here.</span></div></div> : <>
          <div className="route"><Photo k={it.destinationCode} cls="banner" /><div className="ends"><span>{it.origin}</span><i aria-hidden="true"><Icon k="flight" size={22} /></i><span>{it.destination}</span></div>
            <div className="meta">{it.choices && <span className="pill">Option {it.chosen || "A"}</span>}<span><Icon k="moon" size={16} />{it.nights} night{it.nights === 1 ? "" : "s"}</span><span><Icon k="people" size={16} />{it.adults + it.children} traveller{it.adults + it.children === 1 ? "" : "s"}</span><span><Icon k="calendar" size={16} />{dayDate(it.items[0]?.date)}</span></div></div>
          {opts && <Options opts={opts} busy={busy} onSwap={swap} onClose={() => setOpts(null)} />}
          <Items items={it.items} onCompare={(k) => openOptions(k)} />
          <div className="tot stub"><span>Total for everyone<small><Icon k="shield" size={14} c="#9fc7ff" />Protected by Trip Shield</small></span><span>{inr(it.total)}</span></div>
          <div className="row mute" style={{ marginTop: 6, fontSize: 13 }}><span>Budget {inr(it.budget)}</span><span className="sp" /><span style={{ color: it.overBudget ? "var(--bad)" : "var(--ok)", fontWeight: 600 }}>{it.overBudget ? `${inr(it.total - it.budget)} over` : `${inr(it.budget - it.total)} left`}</span></div>
          <div className="bar seg">{["flight", "hotel", "transfer", "tour"].map((t) => { const sum = it.items.filter((i) => i.type === t).reduce((a, i) => a + (i.cost || 0), 0); return sum ? <i key={t} title={`${t}: ${inr(sum)}`} style={{ width: (sum / Math.max(it.total, it.budget)) * 100 + "%", background: it.overBudget ? "var(--bad)" : TONE[t][0] }} /> : null; })}</div>
          <div className="legend">{[["flight", "Flights"], ["hotel", "Hotel"], ["transfer", "Transfers"], ["tour", "Activities"]].map(([t, l]) => { const sum = it.items.filter((i) => i.type === t).reduce((a, i) => a + (i.cost || 0), 0); return sum ? <span key={t}><i style={{ background: TONE[t][0] }} />{l} {inr(sum)}</span> : null; })}</div>
        </>}
      </div>
    </div>);
}

function Trips({ trips, setTrips, go }) {
  const [sel, setSel] = useState(0); const [q, setQ] = useState(""); const [chat, setChat] = useState([]); const [busy, setBusy] = useState(false);
  const trip = trips[sel] || trips[0]; const end = useRef(null);
  useEffect(() => { if (chat.length) end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [chat, busy]);
  if (!trip) return <div className="card empty">No bookings yet. Plan a trip and book it first.<div style={{ marginTop: 12 }}><button className="btn" onClick={() => go("plan")}>Plan a trip</button></div></div>;
  const ask = async (question) => {
    if (!question.trim() || busy) return; setBusy(true); setQ("");
    const c = [...chat, { role: "user", content: question }]; setChat(c);
    try { const r = await post("/api/ask", { trip, question }); setChat([...c, { role: "assistant", content: r.answer, action: r.action, choices: r.choices }]); }
    catch { setChat([...c, { role: "assistant", content: "Couldn't reach the assistant. Try again." }]); }
    setBusy(false);
  };
  const doCancel = async (action) => {
    setBusy(true);
    try {
      const updated = await post("/api/cancel", { trip, confirmation: action.itemConfirmation });
      setTrips(trips.map((t) => t.id === trip.id ? updated : t));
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
      setTrips(trips.map((t) => t.id === trip.id ? r.trip : t));
      setChat([...chat, { role: "assistant", content: r.message }]);
    } catch { setChat([...chat, { role: "assistant", content: "The supplier didn't accept that change just now, so nothing has changed. Ask again and I'll re-quote it." }]); }
    setBusy(false);
  };
  const last = chat[chat.length - 1];
  return (
    <div className="grid">
      <div className="card">
        <h3><Tile k="bag" cls="hico" />My trips <span className="sp" />{trips.length > 1 && <select value={trips[sel] ? sel : 0} onChange={(e) => { setSel(+e.target.value); setChat([]); }} aria-label="Trip">{trips.map((t, i) => <option key={t.id} value={i}>{t.traveller} · {t.destination} · {t.id}</option>)}</select>}</h3>
        <div className="row"><span className="pill">{trip.id}</span><b>{trip.traveller}</b><span className="mute">{trip.origin} → {trip.destination} · {longDate(trip.startDate)}, {trip.nights} night{trip.nights === 1 ? "" : "s"}</span></div>
        <Items items={trip.items} showStatus onVoucher={voucher} />
        <h3 style={{ marginTop: 20 }}><Tile k="log" cls="hico" />Activity log</h3>
        <div className="tl">{trip.log.map((l, i) => <div key={i}><span className="mute" style={{ fontSize: 12 }}>{new Date(l.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span><br />{l.text}</div>)}</div>
      </div>
      <div className="card chat">
        <h3><Tile k="chat" cls="hico" />Ask about this booking</h3>
        <div className="msgs" role="log" aria-live="polite">
          {chat.length === 0 && <div className="empty start">Ask anything about the trip, get vouchers, or change and cancel bookings.
            <div className="chips">{["What time is my pickup?", "Change hotel dates", "Add a tour on day 3", "Move my flight a day later", "Move my return flight a day later", `Cancel the ${(trip.items.find((i) => i.type === "tour" && i.status !== "Cancelled")?.title || "tour").split(/,| with| and /)[0]}`].map((s) => <Chip key={s} s={s} onClick={() => ask(s)} />)}</div></div>}
          {chat.map((m, i) => <div key={i} className={"m " + (m.role === "user" ? "u" : "a")}>{m.content}</div>)}
          {last?.action?.type === "modify" && !busy && <div className="row"><button className="btn ok" onClick={() => doModify(last.action)}>{last.action.delta > 0 ? `Yes, change it (+${inr(last.action.delta)})` : "Yes, make the change"}</button><button className="btn ghost" onClick={() => setChat([...chat, { role: "assistant", content: "Okay, I've left the booking as it is." }])}>Keep as is</button></div>}
          {last?.choices?.length > 0 && !busy && <div className="chips">{last.choices.map((s) => <Chip key={s} s={s} onClick={() => ask(s)} />)}</div>}
          {last?.action?.type === "cancel" && !busy && <div className="row"><button className="btn bad" onClick={() => doCancel(last.action)}>Yes, cancel it</button><button className="btn ghost" onClick={() => setChat([...chat, { role: "assistant", content: "Okay, I've left it as it is." }])}>Keep it</button></div>}
          {busy && <Typing label="Checking your booking" />}
          <div ref={end} />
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
      <h3><Tile k="shield" cls="hico" />Trip Shield, all trips <span className="sp" />{now && <span className="live"><i />Live · last scan {now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>}</h3>
      <p className="mute" style={{ marginTop: 0 }}>Trip Shield watches every flight, transfer, hotel and tour on booked trips and plans the minimum-cost fix when something breaks. Nothing is sent to suppliers until you approve.</p>
      <div className="tiles">
        <div className="tile all"><Tile k="shield" size={22} cls="tico" /><b>{trips.length}</b><span>Trips watched</span></div>
        <div className="tile risk"><Tile k="warn" size={22} cls="tico" /><b>{count("risk")}</b><span>At risk</span></div>
        <div className="tile fixed"><Tile k="swap" size={22} cls="tico" /><b>{count("fixed")}</b><span>Fixed</span></div>
        <div className="tile track"><Tile k="check" size={22} cls="tico" /><b>{count("track")}</b><span>On track</span></div>
      </div>
      {err && <div className="errbox">{err}</div>}
      {trips.length === 0 ? <div className="empty">No booked trips yet. Load three sample trips to see the agent view, or plan and book one.
        <div className="row" style={{ justifyContent: "center", marginTop: 12 }}><button className="btn" onClick={onLoadDemo} disabled={busy}>{busy ? "Loading…" : "Load demo data"}</button><button className="btn ghost" onClick={() => go("plan")}>Plan a trip</button></div></div> : <>
        <div className="trows">{rows.map(({ t, i }) => {
          const [label, cls] = statusOf(t);
          const fl = t.items.find((x) => x.type === "flight" && x.status !== "Cancelled");
          return (
            <div key={t.id} className={"trow pop " + cls} onClick={() => onOpen(i)} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onOpen(i)}>
              <Photo k={destCode(t)} cls="tphoto" /><div className="tmain"><div className="row" style={{ gap: 8 }}><b>{t.traveller}</b><span className={"st " + cls}>{label}</span></div>
                <div className="mute" style={{ fontSize: 13 }}>{t.origin} → {t.destination} · {shortDate(t.startDate)} · {t.nights} night{t.nights === 1 ? "" : "s"}{fl ? ` · ${fl.flightNo}` : ""} · {t.id}</div>
                <div style={{ fontSize: 13, marginTop: 3 }}>{t.shield?.status === "at_risk" ? `${t.shield.event}. ${t.shield.impacts ?? ""} booking${t.shield.impacts === 1 ? "" : "s"} at risk; fix plan ready (minimum cost ${inr(t.shield.minCost)}).` : t.shield?.status === "fixed" ? `${t.shield.event}. Fixed and approved${t.shield.extraCost ? `, extra cost ${inr(t.shield.extraCost)}` : " at no extra cost"}.` : !fl ? "Flight cancelled by the traveller, so there is no flight to watch." : "Flight on time, all suppliers confirmed."}</div></div>
              <RouteMap from={t.origin} to={t.destination} late={cls === "risk"} /><button className={"btn sm" + (cls === "risk" ? " bad" : " ghost")} onClick={(e) => { e.stopPropagation(); onOpen(i); }}>{cls === "risk" ? "Review fixes" : "Open"}</button>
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
    } catch (e) { setPlan(null); setErr(e.say || "Couldn't build a fix plan just now. Nothing has been sent to suppliers. Try again."); }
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
  // A delay already approved on this trip is written after the original time, so the last one is current.
  const arrives = fl ? ([...fl.detail.matchAll(/lands (?:day \d+, )?(\d\d:\d\d)/g)].pop()?.[1] || "") : "";
  return (
    <div className="grid">
      <div className="card">
        <h3><button className="link" style={{ marginTop: 0, fontSize: 14 }} onClick={onBack}>← All trips</button><span className="sp" /><Tile k="shield" cls="hico" />Agent console</h3>
        {trip.shield?.status === "at_risk" && trip.shield.pending && !plan && <div className="alert pop"><Icon k="warn" /><b>{trip.shield.event}</b><span className="sp" /><button className="btn sm bad" disabled={busy} onClick={() => { setKind(trip.shield.pending.kind); runPlan(trip.shield.pending); }}>Review fix plan</button></div>}
        {plan?.flight && <div className="delaycard pop"><div><div className="dl">{plan.headline}</div><div className="mute" style={{ fontSize: 13 }}>Arrival {plan.flight.oldArr} → <b style={{ color: "var(--bad)" }}>{plan.flight.newArr}</b>. {plan.impacts.length} booking{plan.impacts.length === 1 ? "" : "s"} to fix.</div></div><Clock from={plan.flight.oldArr} to={plan.flight.newArr} /></div>}
        <div className="flightbar">
          <div><div className="lbl">Watching</div><Flaps text={fl?.flightNo || fl?.title.split(" → ")[0].split(" ").slice(-3, -1).join(" ") || "NO FLIGHT"} /></div>
          <div className="who">{trip.origin} → {trip.destination}<br /><span>{trip.traveller}, {trip.id}</span></div><span className="sp" />
          <div className="arr">{fl && <div className="lbl">{plan?.flight?.cancelled ? "Cancelled, now" : plan?.flight?.missed ? "Missed, now" : plan?.flight?.switched ? "Switched, now" : plan?.flight ? "Now arrives" : "Arrives"}</div>}
            {plan?.flight ? <div className="row" style={{ gap: 8, justifyContent: "flex-end" }}><s>{plan.flight.oldArr}</s><Flaps text={plan.flight.newArr} late /></div> : <Flaps text={arrives} />}</div></div>
        <div className="row" style={{ marginTop: 12 }}>
          <span className="mute">Demo control:</span>
          <select value={kind} onChange={(e) => { setKind(e.target.value); reset(); }} aria-label="Disruption type">{EVENTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          {kind === "delay" && <select value={delay} onChange={(e) => setDelay(+e.target.value)} aria-label="Delay">{[60, 120, 220, 300, 420, 600, 900, 1440].map((m) => <option key={m} value={m}>by {Math.floor(m / 60)}h{m % 60 ? ` ${m % 60}m` : ""}{m >= 360 ? " (long)" : ""}</option>)}</select>}
          {kind === "tour" && (tours.length ? <select value={tourConf || tours.find((t) => t.day > 0)?.confirmation || tours[0].confirmation} onChange={(e) => setTourConf(e.target.value)} aria-label="Tour">{tours.map((t) => <option key={t.confirmation} value={t.confirmation}>Day {t.day + 1}: {t.title.split(/,| with/)[0]}</option>)}</select> : <span className="mute">No tours on this trip</span>)}
          <button className="btn bad" onClick={simulate} disabled={busy || (kind === "tour" ? !tours.length : !fl)}>Simulate</button></div>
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
                <div key={o.id} className={"opt pickable " + (choices[imp.itemId] === o.id ? "on" : "")} onClick={() => pick(imp, o)}>
                  <input type="radio" readOnly checked={choices[imp.itemId] === o.id} aria-label={o.label} />
                  <div>{o.label}{o.id === imp.options[0].id && <span className="pill" style={{ marginLeft: 6 }}>Minimum cost</span>}<br /><small>{o.channel} · {o.detail}</small></div>
                  <span className="cost">{imp.replans ? <>{o.cost ? inr(o.cost) : "No extra cost"}<br /><small className="mute" style={{ fontWeight: 400 }}>seat {inr(o.seatCost)} + fixes {inr(o.groundCost)}</small></> : o.cost ? inr(o.cost) : "No extra cost"}</span></div>))}
            </div>))}
          <div className="tot"><span>Extra cost of this plan</span><span>{inr(chosenCost)} <small className="mute">(worst case {inr(plan.worstCost)})</small></span></div>
          {!result && <button className="btn ok" style={{ width: "100%", marginTop: 10, padding: 14 }} onClick={approve} disabled={busy}>{busy ? "Working…" : "Approve all fixes"}</button>}
        </>}
      </div>
      <div className="card">
        <h3><Tile k="send" cls="hico" />What happens after approval</h3>
        {!result ? <div className="empty">{plan ? "Review the plan, change any option, then approve. Nothing is sent before you approve." : "Pick a disruption and press Simulate to see Trip Shield plan the fixes."}</div> : <>
          <div className="tl">{result.steps.map((s, i) => <div key={i} className="pop"><b>{s.item}</b><br />{s.action} · <span className="mute">{s.channel} · {s.state}{s.cost ? ` · ${inr(s.cost)}` : ""}</span></div>)}
            <div className="pop"><b>Traveller</b><br />WhatsApp sent</div></div>
          <div className="wa pop"><RouteMap from={trip.origin} to={trip.destination} /><div className="wah"><Icon k="chat" size={16} c="#12a36b" />WhatsApp to traveller</div>{result.travellerMsg}</div>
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
  // Clearing wipes every booking, so it takes a second tap within 4 seconds.
  const [sure, setSure] = useState(false);
  useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 4000); return () => clearTimeout(t); }, [sure]);
  const reset = () => { if (!sure) { setSure(true); return; } setSure(false); setState({ messages: [], prefs: {}, itinerary: null }); setTrips([]); setTab("plan"); };
  return (<>
    <div className="top"><div className="topin">
      <div className="brand"><span className="mark"><Icon k="flight" size={20} c="#fff" /></span>TripPilot <small>with Trip Shield, for TBO agents</small></div>
      <div className="tabs">{[["plan", "Plan & book", "spark"], ["trips", "My trips", "bag"], ["shield", "Trip Shield", "shield"]].map(([k, l, ic]) => <button key={k} className={"tab " + (tab === k ? "on" : "")} onClick={() => setTab(k)}><Icon k={ic} size={22} />{l}{k !== "plan" && trips.length ? ` (${trips.length})` : ""}</button>)}
        <button className={"tab" + (sure ? " sure" : "")} onClick={reset} title="Clear all trips and chat" aria-label={sure ? "Tap again to clear all trips and chat" : "Clear all trips and chat"}><Icon k="reset" size={22} c={sure ? "#e5484d" : undefined} />{sure ? "Tap to clear" : "Reset"}</button></div>
    </div></div>
    <div className="wrap">{!ready ? <div className="empty">Loading…</div> :
      tab === "plan" ? <Plan state={state} setState={setState} onBooked={(t) => { setTrips([t, ...trips]); setState({ messages: [], prefs: {}, itinerary: null }); setTab("trips"); }} /> :
      tab === "trips" ? <Trips trips={trips} setTrips={setTrips} go={setTab} /> : <Shield trips={trips} setTrips={setTrips} go={setTab} />}</div>
    <div className="foot">Photos from Wikimedia Commons. <a href="/credits">Photo credits</a></div>
  </>);
}

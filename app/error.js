"use client";
// Shown if anything on the page crashes, instead of a blank screen. Bookings in this browser are kept.
export default function Error({ reset }) {
  return (
    <div className="wrap"><div className="card empty">
      <h3 style={{ justifyContent: "center" }}>Something went wrong on this screen</h3>
      <p>Your bookings are saved in this browser and nothing was sent to suppliers.</p>
      <div className="row" style={{ justifyContent: "center" }}>
        <button className="btn" onClick={() => reset()}>Try again</button>
        <a className="btn ghost" href="/" style={{ textDecoration: "none" }}>Back to TripPilot</a>
      </div>
    </div></div>);
}

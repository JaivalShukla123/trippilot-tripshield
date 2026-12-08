export default function NotFound() {
  return (
    <div className="wrap"><div className="card empty">
      <h3 style={{ justifyContent: "center" }}>That page doesn't exist</h3>
      <p>TripPilot lives on one page: plan and book, my trips, and Trip Shield.</p>
      <a className="btn" href="/" style={{ textDecoration: "none", display: "inline-block" }}>Open TripPilot</a>
    </div></div>);
}

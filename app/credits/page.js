import { PHOTOS } from "../../lib/photos.js";
export const metadata = { title: "Photo credits · TripPilot" };
// Lists every photo the app shows, with its author and licence, as the licences require.
export default function Credits() {
  return (
    <div className="wrap"><div className="card">
      <h3>Photo credits</h3>
      <p className="mute">All photos are from Wikimedia Commons and used under the licence shown. Click a name to see the original.</p>
      <ul className="credits">{Object.entries(PHOTOS).map(([k, [, page, lic, who]]) => <li key={k}><a href={page}>{decodeURIComponent(page.split("File:")[1]).replace(/_/g, " ")}</a> by {who}, {lic}</li>)}</ul>
      <a className="btn" href="/" style={{ textDecoration: "none", display: "inline-block" }}>Back to TripPilot</a>
    </div></div>);
}

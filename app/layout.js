import "./globals.css";
export const metadata = { title: "TripPilot with Trip Shield", description: "Travel agent copilot for TBO: plan, book and protect trips." };
export default function RootLayout({ children }) {
  return (<html lang="en"><body>{children}</body></html>);
}

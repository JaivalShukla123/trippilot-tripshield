import "./globals.css";
import { Lato, Overpass_Mono } from "next/font/google";

// Lato: the friendly, rounded sans that Indian travel apps use.
const sans = Lato({ subsets: ["latin"], weight: ["400", "700", "900"], variable: "--f-sans", display: "swap" });
const mono = Overpass_Mono({ subsets: ["latin"], weight: ["600"], variable: "--f-board", display: "swap" });

export const metadata = { title: "TripPilot with Trip Shield", description: "Travel agent copilot for TBO: plan, book and protect trips." };
export const viewport = { themeColor: "#0a7cff" };
export default function RootLayout({ children }) {
  return (<html lang="en" className={`${sans.variable} ${mono.variable}`}><body>{children}</body></html>);
}

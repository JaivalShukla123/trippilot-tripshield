import "./globals.css";
import { Overpass, Overpass_Mono } from "next/font/google";

// Overpass descends from Highway Gothic, the lettering of road and airport signs.
const sans = Overpass({ subsets: ["latin"], weight: ["400", "600", "700", "800"], variable: "--f-sans", display: "swap" });
const mono = Overpass_Mono({ subsets: ["latin"], weight: ["600"], variable: "--f-board", display: "swap" });

export const metadata = { title: "TripPilot with Trip Shield", description: "Travel agent copilot for TBO: plan, book and protect trips." };
export const viewport = { themeColor: "#0c3b3a" };
export default function RootLayout({ children }) {
  return (<html lang="en" className={`${sans.variable} ${mono.variable}`}><body>{children}</body></html>);
}

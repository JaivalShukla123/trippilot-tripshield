// Mock TBO-style inventory. All names, prices and policies are sample data for the demo.
export const CITIES = {
  DXB: { code: "DXB", name: "Dubai", country: "UAE", tz: "+04:00" },
  SIN: { code: "SIN", name: "Singapore", country: "Singapore", tz: "+08:00" },
  DPS: { code: "DPS", name: "Bali", country: "Indonesia", tz: "+08:00" },
  GOI: { code: "GOI", name: "Goa", country: "India", tz: "+05:30" },
  BOM: { code: "BOM", name: "Mumbai", country: "India", tz: "+05:30" },
  DEL: { code: "DEL", name: "Delhi", country: "India", tz: "+05:30" },
  BLR: { code: "BLR", name: "Bengaluru", country: "India", tz: "+05:30" },
  AMD: { code: "AMD", name: "Ahmedabad", country: "India", tz: "+05:30" },
  HYD: { code: "HYD", name: "Hyderabad", country: "India", tz: "+05:30" },
  MAA: { code: "MAA", name: "Chennai", country: "India", tz: "+05:30" },
  CCU: { code: "CCU", name: "Kolkata", country: "India", tz: "+05:30" },
  PNQ: { code: "PNQ", name: "Pune", country: "India", tz: "+05:30" },
  COK: { code: "COK", name: "Kochi", country: "India", tz: "+05:30" },
  JAI: { code: "JAI", name: "Jaipur", country: "India", tz: "+05:30" },
  LKO: { code: "LKO", name: "Lucknow", country: "India", tz: "+05:30" },
};
export const DESTINATIONS = ["DXB", "SIN", "DPS", "GOI"];
export const ORIGINS = Object.keys(CITIES).filter((c) => !DESTINATIONS.includes(c));

// What each destination is like, used to recommend one when the traveller has no destination yet.
// `warm` lists months (1-12) with pleasant, warm weather. `minNights` is the shortest sensible stay.
export const DEST_INFO = {
  DXB: { warm: [1, 2, 3, 4, 10, 11, 12], tags: ["shopping", "adventure", "family", "luxury", "iconic", "beach"], visa: "e-visa", minNights: 3, blurb: "desert safaris, beaches and big-city shopping" },
  SIN: { warm: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], tags: ["family", "kids", "food", "iconic", "city"], visa: "e-visa", minNights: 3, blurb: "theme parks, gardens and hawker food, easy with kids" },
  DPS: { warm: [4, 5, 6, 7, 8, 9, 10], tags: ["beach", "couple", "culture", "adventure", "budget"], visa: "visa on arrival", minNights: 4, blurb: "beaches, temples and rice terraces at good value" },
  GOI: { warm: [11, 12, 1, 2, 3], tags: ["beach", "couple", "food", "budget", "culture"], visa: "no visa", minNights: 2, blurb: "beaches and Goan food, no visa and short flights" },
};

// Flight prices are per adult, return, INR. Child = 75%.
// changeFee is per person to move the date (plus any fare difference). `via` marks a one-stop itinerary.
const fl = (id, airline, flightNo, from, to, dep, arr, returnNo, returnDep, returnArr, price, baggage, refundable, changeFee, via) =>
  ({ id, airline, flightNo, from, to, dep, arr, returnNo, returnDep, returnArr, price, baggage, refundable, changeFee, ...(via ? { via } : {}) });

export const FLIGHTS = [
  // Dubai
  fl("FL-EK511", "Emirates", "EK 511", "BOM", "DXB", "12:05", "14:30", "EK 500", "21:45", "02:20+1", 38500, "30 kg", true, 0),
  fl("FL-6E1451", "IndiGo", "6E 1451", "BOM", "DXB", "05:40", "07:30", "6E 1452", "09:15", "14:00", 24900, "20 kg", false, 3500),
  fl("FL-AI983", "Air India", "AI 983", "BOM", "DXB", "18:10", "20:05", "AI 984", "21:40", "02:30+1", 29800, "25 kg", true, 2500),
  fl("FL-EK513", "Emirates", "EK 513", "DEL", "DXB", "10:15", "12:45", "EK 512", "22:10", "03:20+1", 36900, "30 kg", true, 0),
  fl("FL-6E25", "IndiGo", "6E 25", "DEL", "DXB", "07:05", "09:20", "6E 26", "10:45", "15:50", 23600, "20 kg", false, 3500),
  fl("FL-EK539", "Emirates", "EK 539", "AMD", "DXB", "04:35", "06:40", "EK 538", "22:05", "02:35+1", 34900, "30 kg", true, 0),
  fl("FL-6E1477", "IndiGo", "6E 1477", "AMD", "DXB", "11:20", "13:15", "6E 1478", "14:30", "18:55", 22400, "20 kg", false, 3500),
  fl("FL-EK529", "Emirates", "EK 529", "HYD", "DXB", "09:50", "12:20", "EK 528", "21:50", "03:00+1", 36200, "30 kg", true, 0),
  fl("FL-6E1441", "IndiGo", "6E 1441", "HYD", "DXB", "06:10", "08:35", "6E 1442", "10:00", "15:20", 23100, "20 kg", false, 3500),
  fl("FL-EK543", "Emirates", "EK 543", "MAA", "DXB", "09:45", "12:40", "EK 542", "21:35", "03:05+1", 37400, "30 kg", true, 0),
  fl("FL-EK573", "Emirates", "EK 573", "CCU", "DXB", "09:30", "13:05", "EK 572", "21:55", "04:30+1", 39800, "30 kg", true, 0),
  fl("FL-6E1485", "IndiGo", "6E 1485", "PNQ", "DXB", "10:40", "12:35", "6E 1486", "13:50", "18:30", 23800, "20 kg", false, 3500),
  fl("FL-EK531", "Emirates", "EK 531", "COK", "DXB", "10:05", "12:55", "EK 530", "21:30", "03:15+1", 33600, "30 kg", true, 0),
  fl("FL-6E1465", "IndiGo", "6E 1465", "JAI", "DXB", "08:30", "10:40", "6E 1466", "12:00", "17:10", 24600, "20 kg", false, 3500),
  fl("FL-6E1431", "IndiGo", "6E 1431", "LKO", "DXB", "07:15", "09:55", "6E 1432", "11:15", "17:00", 25200, "20 kg", false, 3500),
  fl("FL-EK565", "Emirates", "EK 565", "BLR", "DXB", "10:00", "12:40", "EK 564", "21:25", "02:55+1", 37800, "30 kg", true, 0),

  // Singapore (direct from most metros; Jaipur and Lucknow connect in Delhi)
  fl("FL-SQ421", "Singapore Airlines", "SQ 421", "BOM", "SIN", "07:40", "15:35", "SQ 424", "19:30", "21:45", 44800, "30 kg", true, 0),
  fl("FL-6E1011", "IndiGo", "6E 1011", "BOM", "SIN", "14:20", "22:15", "6E 1012", "23:40", "02:05+1", 27600, "20 kg", false, 3500),
  fl("FL-AI342", "Air India", "AI 342", "BOM", "SIN", "10:50", "18:45", "AI 343", "20:10", "22:30", 33900, "25 kg", true, 2500),
  fl("FL-SQ403", "Singapore Airlines", "SQ 403", "DEL", "SIN", "09:15", "17:15", "SQ 402", "20:50", "00:05+1", 46200, "30 kg", true, 0),
  fl("FL-6E1013", "IndiGo", "6E 1013", "DEL", "SIN", "06:00", "14:00", "6E 1014", "15:10", "18:25", 28400, "20 kg", false, 3500),
  fl("FL-SQ511", "Singapore Airlines", "SQ 511", "BLR", "SIN", "08:05", "14:55", "SQ 510", "19:40", "21:35", 41900, "30 kg", true, 0),
  fl("FL-6E1005", "IndiGo", "6E 1005", "BLR", "SIN", "12:35", "19:25", "6E 1006", "20:30", "22:20", 25800, "20 kg", false, 3500),
  fl("FL-SQ529", "Singapore Airlines", "SQ 529", "MAA", "SIN", "09:00", "15:30", "SQ 528", "20:15", "21:55", 40600, "30 kg", true, 0),
  fl("FL-6E1027", "IndiGo", "6E 1027", "MAA", "SIN", "06:50", "13:20", "6E 1028", "14:30", "16:10", 24900, "20 kg", false, 3500),
  fl("FL-SQ523", "Singapore Airlines", "SQ 523", "HYD", "SIN", "09:45", "16:35", "SQ 522", "19:55", "21:50", 42300, "30 kg", true, 0),
  fl("FL-6E1029", "IndiGo", "6E 1029", "HYD", "SIN", "06:30", "13:20", "6E 1030", "14:35", "16:30", 26200, "20 kg", false, 3500),
  fl("FL-6E1053", "IndiGo", "6E 1053", "CCU", "SIN", "07:20", "13:50", "6E 1054", "15:00", "16:40", 25400, "20 kg", false, 3500),
  fl("FL-TR531", "Scoot", "TR 531", "COK", "SIN", "10:25", "17:05", "TR 530", "18:10", "19:50", 23900, "20 kg", false, 4000),
  fl("FL-6E1045", "IndiGo", "6E 1045", "AMD", "SIN", "08:35", "16:05", "6E 1046", "17:20", "20:00", 27900, "20 kg", false, 3500),
  fl("FL-6E1023", "IndiGo", "6E 1023", "PNQ", "SIN", "07:00", "14:55", "6E 1024", "16:05", "18:35", 28800, "20 kg", false, 3500),
  fl("FL-AI1792", "Air India", "AI 1792", "JAI", "SIN", "06:10", "17:15", "AI 1793", "20:10", "02:40+1", 36400, "25 kg", true, 2500, "DEL"),
  fl("FL-AI1794", "Air India", "AI 1794", "LKO", "SIN", "06:45", "17:15", "AI 1795", "20:10", "02:55+1", 37100, "25 kg", true, 2500, "DEL"),

  // Bali (direct from Bengaluru, Mumbai and Delhi; other cities connect in Singapore or Delhi)
  fl("FL-6E1601", "IndiGo", "6E 1601", "BLR", "DPS", "09:00", "17:30", "6E 1602", "18:45", "23:30", 33800, "20 kg", false, 3500),
  fl("FL-6E1603", "IndiGo", "6E 1603", "BOM", "DPS", "06:30", "15:30", "6E 1604", "16:45", "22:00", 35600, "20 kg", false, 3500),
  fl("FL-AI2145", "Air India", "AI 2145", "DEL", "DPS", "07:30", "17:15", "AI 2146", "18:30", "00:20+1", 38900, "25 kg", true, 2500),
  fl("FL-SQ946B", "Singapore Airlines", "SQ 421/946", "BOM", "DPS", "07:40", "19:30", "SQ 947/424", "13:20", "21:45", 52400, "30 kg", true, 0, "SIN"),
  fl("FL-SQ946D", "Singapore Airlines", "SQ 403/946", "DEL", "DPS", "09:15", "19:30", "SQ 947/402", "13:20", "00:05+1", 53800, "30 kg", true, 0, "SIN"),
  fl("FL-SQ946L", "Singapore Airlines", "SQ 511/946", "BLR", "DPS", "08:05", "19:30", "SQ 947/510", "13:20", "21:35", 49600, "30 kg", true, 0, "SIN"),
  fl("FL-SQ946M", "Singapore Airlines", "SQ 529/946", "MAA", "DPS", "09:00", "19:30", "SQ 947/528", "13:20", "21:55", 48900, "30 kg", true, 0, "SIN"),
  fl("FL-SQ946H", "Singapore Airlines", "SQ 523/946", "HYD", "DPS", "09:45", "19:30", "SQ 947/522", "13:20", "21:50", 50200, "30 kg", true, 0, "SIN"),
  fl("FL-6E1653", "IndiGo", "6E 1053/1607", "CCU", "DPS", "07:20", "19:55", "6E 1608/1054", "11:10", "16:40", 36800, "20 kg", false, 3500, "SIN"),
  fl("FL-TR285", "Scoot", "TR 531/285", "COK", "DPS", "10:25", "21:40", "TR 284/530", "13:05", "19:50", 34200, "20 kg", false, 4000, "SIN"),
  fl("FL-6E1645", "IndiGo", "6E 1045/1607", "AMD", "DPS", "08:35", "19:55", "6E 1608/1046", "11:10", "20:00", 38400, "20 kg", false, 3500, "SIN"),
  fl("FL-6E1623", "IndiGo", "6E 1023/1607", "PNQ", "DPS", "07:00", "19:55", "6E 1608/1024", "11:10", "18:35", 38900, "20 kg", false, 3500, "SIN"),
  fl("FL-AI2147", "Air India", "AI 2147", "JAI", "DPS", "04:20", "17:15", "AI 2148", "18:30", "03:10+1", 42500, "25 kg", true, 2500, "DEL"),
  fl("FL-AI2149", "Air India", "AI 2149", "LKO", "DPS", "04:05", "17:15", "AI 2150", "18:30", "03:25+1", 43200, "25 kg", true, 2500, "DEL"),

  // Goa (domestic, direct from every origin city)
  fl("FL-6E5383", "IndiGo", "6E 5383", "BOM", "GOI", "07:10", "08:20", "6E 5384", "20:40", "21:50", 7800, "15 kg", false, 2500),
  fl("FL-AI663", "Air India", "AI 663", "BOM", "GOI", "13:30", "14:40", "AI 664", "15:25", "16:35", 9200, "15 kg", true, 2000),
  fl("FL-6E2112", "IndiGo", "6E 2112", "DEL", "GOI", "06:15", "08:50", "6E 2113", "19:30", "22:05", 12400, "15 kg", false, 2500),
  fl("FL-AI883", "Air India", "AI 883", "DEL", "GOI", "11:00", "13:35", "AI 884", "14:20", "16:55", 14800, "15 kg", true, 2000),
  fl("FL-6E556", "IndiGo", "6E 556", "BLR", "GOI", "08:40", "09:50", "6E 557", "21:00", "22:10", 7200, "15 kg", false, 2500),
  fl("FL-AI951", "Air India", "AI 951", "BLR", "GOI", "15:00", "16:10", "AI 952", "16:55", "18:05", 8600, "15 kg", true, 2000),
  fl("FL-6E6157", "IndiGo", "6E 6157", "AMD", "GOI", "09:30", "11:10", "6E 6158", "18:15", "19:55", 9600, "15 kg", false, 2500),
  fl("FL-6E6303", "IndiGo", "6E 6303", "HYD", "GOI", "10:15", "11:30", "6E 6304", "19:05", "20:20", 8100, "15 kg", false, 2500),
  fl("FL-6E6941", "IndiGo", "6E 6941", "MAA", "GOI", "12:10", "13:40", "6E 6942", "17:50", "19:20", 8900, "15 kg", false, 2500),
  fl("FL-6E6112", "IndiGo", "6E 6112", "CCU", "GOI", "07:00", "09:40", "6E 6113", "18:40", "21:20", 13600, "15 kg", false, 2500),
  fl("FL-6E6411", "IndiGo", "6E 6411", "PNQ", "GOI", "11:40", "12:45", "6E 6412", "20:05", "21:10", 6900, "15 kg", false, 2500),
  fl("FL-6E6461", "IndiGo", "6E 6461", "COK", "GOI", "13:15", "14:35", "6E 6462", "17:30", "18:50", 7600, "15 kg", false, 2500),
  fl("FL-6E6721", "IndiGo", "6E 6721", "JAI", "GOI", "06:45", "09:10", "6E 6722", "19:40", "22:05", 11800, "15 kg", false, 2500),
  fl("FL-6E6893", "IndiGo", "6E 6893", "LKO", "GOI", "08:25", "11:00", "6E 6894", "18:20", "20:55", 12900, "15 kg", false, 2500),
];

// Hotel prices are per room per night, INR. One room fits 2 adults + 2 children.
export const HOTELS = [
  { id: "HT-ATL", city: "DXB", name: "Atlantis The Palm", area: "Palm Jumeirah", stars: 5, price: 42000, tags: ["family", "beach", "waterpark", "luxury"], cancel: "Free cancellation until 3 days before", checkIn: "15:00", supplier: "Supplier A" },
  { id: "HT-JBR", city: "DXB", name: "Rove La Mer Beach", area: "Jumeirah", stars: 3, price: 9800, tags: ["family", "beach", "budget"], cancel: "Free cancellation until 24h before", checkIn: "15:00", supplier: "Supplier B" },
  { id: "HT-CRK", city: "DXB", name: "Hyatt Regency Creek Heights", area: "Dubai Creek", stars: 5, price: 15600, tags: ["family", "city", "value"], cancel: "Free cancellation until 48h before", checkIn: "14:00", supplier: "Supplier C" },
  { id: "HT-DTN", city: "DXB", name: "Address Downtown", area: "Downtown", stars: 5, price: 31500, tags: ["city", "shopping", "luxury", "couple"], cancel: "Non-refundable", checkIn: "15:00", supplier: "Supplier A" },
  { id: "HT-MRN", city: "DXB", name: "Marina Byblos Hotel", area: "Dubai Marina", stars: 4, price: 11200, tags: ["city", "beach", "value", "couple"], cancel: "Free cancellation until 24h before", checkIn: "14:00", supplier: "Supplier D" },

  { id: "HT-MBS", city: "SIN", name: "Marina Bay Sands", area: "Marina Bay", stars: 5, price: 58000, tags: ["luxury", "iconic", "couple", "city"], cancel: "Free cancellation until 3 days before", checkIn: "15:00", supplier: "Supplier A" },
  { id: "HT-SGL", city: "SIN", name: "Shangri-La Singapore", area: "Orchard", stars: 5, price: 32000, tags: ["family", "luxury", "shopping"], cancel: "Free cancellation until 48h before", checkIn: "14:00", supplier: "Supplier C" },
  { id: "HT-PRC", city: "SIN", name: "Parkroyal Collection Pickering", area: "Chinatown", stars: 5, price: 24000, tags: ["city", "couple", "food"], cancel: "Non-refundable", checkIn: "15:00", supplier: "Supplier D" },
  { id: "HT-VSE", city: "SIN", name: "Village Hotel Sentosa", area: "Sentosa", stars: 4, price: 16500, tags: ["family", "kids", "beach", "value"], cancel: "Free cancellation until 24h before", checkIn: "15:00", supplier: "Supplier B" },
  { id: "HT-BOS", city: "SIN", name: "Hotel Boss", area: "Kallang", stars: 3, price: 8900, tags: ["budget", "value", "city"], cancel: "Free cancellation until 24h before", checkIn: "15:00", supplier: "Supplier B" },

  { id: "HT-AYA", city: "DPS", name: "AYANA Resort", area: "Jimbaran", stars: 5, price: 26000, tags: ["luxury", "couple", "beach"], cancel: "Free cancellation until 3 days before", checkIn: "15:00", supplier: "Supplier A" },
  { id: "HT-MUL", city: "DPS", name: "The Mulia", area: "Nusa Dua", stars: 5, price: 34000, tags: ["luxury", "beach", "family"], cancel: "Non-refundable", checkIn: "15:00", supplier: "Supplier C" },
  { id: "HT-PAD", city: "DPS", name: "Padma Resort Legian", area: "Legian", stars: 5, price: 17500, tags: ["family", "kids", "beach", "value"], cancel: "Free cancellation until 48h before", checkIn: "14:00", supplier: "Supplier B" },
  { id: "HT-ALA", city: "DPS", name: "Alaya Resort Ubud", area: "Ubud", stars: 4, price: 11200, tags: ["culture", "couple", "value"], cancel: "Free cancellation until 24h before", checkIn: "14:00", supplier: "Supplier D" },
  { id: "HT-IBL", city: "DPS", name: "ibis Styles Bali Legian", area: "Legian", stars: 3, price: 4800, tags: ["budget", "beach", "family"], cancel: "Free cancellation until 24h before", checkIn: "14:00", supplier: "Supplier B" },

  { id: "HT-TAJ", city: "GOI", name: "Taj Exotica Resort & Spa", area: "Benaulim", stars: 5, price: 24000, tags: ["luxury", "beach", "couple", "family"], cancel: "Free cancellation until 3 days before", checkIn: "14:00", supplier: "Supplier A" },
  { id: "HT-WGO", city: "GOI", name: "W Goa", area: "Vagator", stars: 5, price: 28000, tags: ["luxury", "couple", "beach"], cancel: "Non-refundable", checkIn: "15:00", supplier: "Supplier C" },
  { id: "HT-ALD", city: "GOI", name: "Alila Diwa Goa", area: "Majorda", stars: 5, price: 15500, tags: ["family", "beach", "value"], cancel: "Free cancellation until 48h before", checkIn: "14:00", supplier: "Supplier D" },
  { id: "HT-NOV", city: "GOI", name: "Novotel Goa Candolim", area: "Candolim", stars: 4, price: 9800, tags: ["family", "kids", "beach", "value"], cancel: "Free cancellation until 24h before", checkIn: "14:00", supplier: "Supplier B" },
  { id: "HT-GIN", city: "GOI", name: "Ginger Goa", area: "Panjim", stars: 3, price: 4200, tags: ["budget", "city", "food"], cancel: "Free cancellation until 24h before", checkIn: "12:00", supplier: "Supplier B" },
];

// Transfers: price per vehicle, one way. Policy drives what Trip Shield can change.
export const TRANSFERS = [
  { id: "TR-SED", city: "DXB", name: "Private sedan, airport to hotel", seats: 3, price: 3200, supplier: "Desert Wheels", tracksFlights: false, retimeFee: 0, retimeNoticeMins: 60, waitFeePerHour: 900 },
  { id: "TR-VAN", city: "DXB", name: "Private van, airport to hotel", seats: 7, price: 4600, supplier: "Desert Wheels", tracksFlights: false, retimeFee: 0, retimeNoticeMins: 60, waitFeePerHour: 1200 },
  { id: "TR-SHR", city: "DXB", name: "Shared shuttle, airport to hotel", seats: 40, price: 1100, supplier: "CityLink", tracksFlights: true, retimeFee: 0, retimeNoticeMins: 0, waitFeePerHour: 0, perPerson: true },
  { id: "TR-SIN-SED", city: "SIN", name: "Private sedan, Changi to hotel", seats: 3, price: 3600, supplier: "Merlion Cars", tracksFlights: false, retimeFee: 0, retimeNoticeMins: 90, waitFeePerHour: 1100 },
  { id: "TR-SIN-VAN", city: "SIN", name: "Private 7-seater, Changi to hotel", seats: 7, price: 5200, supplier: "Merlion Cars", tracksFlights: false, retimeFee: 0, retimeNoticeMins: 90, waitFeePerHour: 1400 },
  { id: "TR-SIN-SHR", city: "SIN", name: "Shared coach, Changi to hotel", seats: 40, price: 900, supplier: "Changi Connect", tracksFlights: true, retimeFee: 0, retimeNoticeMins: 0, waitFeePerHour: 0, perPerson: true },
  { id: "TR-DPS-SED", city: "DPS", name: "Private car, Ngurah Rai to hotel", seats: 3, price: 2200, supplier: "Island Rides", tracksFlights: false, retimeFee: 0, retimeNoticeMins: 60, waitFeePerHour: 600 },
  { id: "TR-DPS-VAN", city: "DPS", name: "Private van, Ngurah Rai to hotel", seats: 7, price: 3200, supplier: "Island Rides", tracksFlights: false, retimeFee: 0, retimeNoticeMins: 60, waitFeePerHour: 800 },
  { id: "TR-GOI-SED", city: "GOI", name: "Private sedan, Goa airport to hotel", seats: 3, price: 1800, supplier: "Konkan Cabs", tracksFlights: true, retimeFee: 0, retimeNoticeMins: 0, waitFeePerHour: 0 },
  { id: "TR-GOI-VAN", city: "GOI", name: "Private Innova, Goa airport to hotel", seats: 7, price: 2800, supplier: "Konkan Cabs", tracksFlights: false, retimeFee: 0, retimeNoticeMins: 60, waitFeePerHour: 500 },
];

// Tours: price per person (child 70%). Change and cancel rules matter for changes and disruptions.
// After the free cancellation window the supplier refunds cancelRefundPct of the price.
const DXB_RULES = { freeCancelHoursBefore: 24, cancelRefundPct: 50 };
export const TOURS = [
  { id: "TO-SAF", city: "DXB", name: "Evening desert safari with BBQ dinner", duration: "6h", start: "15:30", price: 4200, tags: ["adventure", "family", "food"], supplier: "Sand Trails", freeChangeHoursBefore: 2, changeFee: 0, slots: ["15:30"], ...DXB_RULES },
  { id: "TO-BRJ", city: "DXB", name: "Burj Khalifa At the Top (124/125)", duration: "1.5h", start: "16:30", price: 3600, tags: ["city", "family", "iconic"], supplier: "Emaar Attractions", freeChangeHoursBefore: 24, changeFee: 450, slots: ["10:00", "16:30", "19:00"], ...DXB_RULES },
  { id: "TO-AQV", city: "DXB", name: "Aquaventure Waterpark day pass", duration: "full day", start: "10:00", price: 6900, tags: ["waterpark", "family", "kids"], supplier: "Atlantis Leisure", freeChangeHoursBefore: 24, changeFee: 0, slots: ["10:00"], ...DXB_RULES },
  { id: "TO-DHW", city: "DXB", name: "Dhow cruise dinner, Marina", duration: "2h", start: "20:00", price: 3100, tags: ["food", "couple", "family"], supplier: "Blue Dhow", freeChangeHoursBefore: 12, changeFee: 300, slots: ["20:00"], ...DXB_RULES },
  { id: "TO-MRL", city: "DXB", name: "Miracle Garden and Global Village", duration: "6h", start: "14:00", price: 2900, tags: ["family", "kids", "shopping"], supplier: "City Tours LLC", freeChangeHoursBefore: 24, changeFee: 250, slots: ["14:00"], ...DXB_RULES },
  { id: "TO-ABU", city: "DXB", name: "Abu Dhabi day trip with Grand Mosque", duration: "10h", start: "08:00", price: 5200, tags: ["culture", "iconic"], supplier: "City Tours LLC", freeChangeHoursBefore: 24, changeFee: 500, slots: ["08:00"], ...DXB_RULES },
  { id: "TO-MUS", city: "DXB", name: "Museum of the Future", duration: "2h", start: "11:00", price: 3500, tags: ["city", "iconic", "kids"], supplier: "MOTF", freeChangeHoursBefore: 24, changeFee: 0, slots: ["11:00", "15:00", "18:00"], ...DXB_RULES },

  { id: "TO-USS", city: "SIN", name: "Universal Studios Singapore day pass", duration: "full day", start: "10:00", price: 6200, tags: ["kids", "family", "adventure", "iconic"], supplier: "Resorts World Sentosa", freeChangeHoursBefore: 48, changeFee: 600, slots: ["10:00"], freeCancelHoursBefore: 72, cancelRefundPct: 0 },
  { id: "TO-GBB", city: "SIN", name: "Gardens by the Bay with Cloud Forest", duration: "3h", start: "18:00", price: 2400, tags: ["iconic", "family", "city"], supplier: "Lion City Tours", freeChangeHoursBefore: 24, changeFee: 0, slots: ["10:00", "14:00", "18:00"], freeCancelHoursBefore: 24, cancelRefundPct: 50 },
  { id: "TO-NSF", city: "SIN", name: "Night Safari with tram ride", duration: "3h", start: "19:30", price: 4100, tags: ["family", "kids", "adventure"], supplier: "Mandai Wildlife", freeChangeHoursBefore: 24, changeFee: 300, slots: ["19:30", "20:30"], freeCancelHoursBefore: 48, cancelRefundPct: 50 },
  { id: "TO-SEA", city: "SIN", name: "Sentosa cable car and SEA Aquarium", duration: "5h", start: "11:00", price: 3900, tags: ["family", "kids", "beach"], supplier: "Lion City Tours", freeChangeHoursBefore: 24, changeFee: 0, slots: ["11:00", "15:00"], freeCancelHoursBefore: 24, cancelRefundPct: 50 },
  { id: "TO-HWK", city: "SIN", name: "River cruise and hawker food walk", duration: "3h", start: "18:30", price: 2900, tags: ["food", "culture", "couple"], supplier: "Makan Trails", freeChangeHoursBefore: 12, changeFee: 250, slots: ["18:30"], freeCancelHoursBefore: 24, cancelRefundPct: 50 },
  { id: "TO-SKY", city: "SIN", name: "Marina Bay Sands SkyPark deck", duration: "1.5h", start: "17:00", price: 2200, tags: ["iconic", "couple", "city"], supplier: "Marina Bay Sands", freeChangeHoursBefore: 24, changeFee: 200, slots: ["10:00", "17:00", "20:00"], freeCancelHoursBefore: 24, cancelRefundPct: 0 },

  { id: "TO-UBD", city: "DPS", name: "Ubud temples, rice terraces and Monkey Forest", duration: "9h", start: "08:00", price: 3400, tags: ["culture", "iconic", "family"], supplier: "Bali Day Trips", freeChangeHoursBefore: 24, changeFee: 0, slots: ["08:00"], freeCancelHoursBefore: 24, cancelRefundPct: 50 },
  { id: "TO-BTR", city: "DPS", name: "Mount Batur sunrise trek", duration: "8h", start: "03:00", price: 4200, tags: ["adventure"], supplier: "Volcano Treks", freeChangeHoursBefore: 24, changeFee: 400, slots: ["03:00"], freeCancelHoursBefore: 48, cancelRefundPct: 30 },
  { id: "TO-NPD", city: "DPS", name: "Nusa Penida island day trip", duration: "10h", start: "07:00", price: 5600, tags: ["beach", "adventure", "iconic"], supplier: "Blue Lagoon Cruises", freeChangeHoursBefore: 48, changeFee: 500, slots: ["07:00"], freeCancelHoursBefore: 48, cancelRefundPct: 50 },
  { id: "TO-ULU", city: "DPS", name: "Uluwatu temple sunset and Kecak dance", duration: "4h", start: "16:00", price: 2600, tags: ["culture", "couple", "iconic"], supplier: "Bali Day Trips", freeChangeHoursBefore: 12, changeFee: 0, slots: ["16:00"], freeCancelHoursBefore: 24, cancelRefundPct: 50 },
  { id: "TO-WTB", city: "DPS", name: "Waterbom Bali day pass", duration: "full day", start: "10:00", price: 3300, tags: ["kids", "waterpark", "family"], supplier: "Waterbom", freeChangeHoursBefore: 24, changeFee: 0, slots: ["10:00"], freeCancelHoursBefore: 24, cancelRefundPct: 0 },
  { id: "TO-CKG", city: "DPS", name: "Balinese cooking class with market visit", duration: "5h", start: "09:00", price: 2800, tags: ["food", "culture", "couple"], supplier: "Ubud Kitchen", freeChangeHoursBefore: 24, changeFee: 200, slots: ["09:00", "15:00"], freeCancelHoursBefore: 24, cancelRefundPct: 50 },

  { id: "TO-DDS", city: "GOI", name: "Dudhsagar waterfalls jeep safari", duration: "9h", start: "07:00", price: 2600, tags: ["adventure", "family"], supplier: "Western Ghats Tours", freeChangeHoursBefore: 24, changeFee: 300, slots: ["07:00"], freeCancelHoursBefore: 48, cancelRefundPct: 50 },
  { id: "TO-OGH", city: "GOI", name: "Old Goa churches and Fontainhas heritage walk", duration: "4h", start: "09:00", price: 1500, tags: ["culture", "iconic", "family"], supplier: "Goa Heritage Walks", freeChangeHoursBefore: 12, changeFee: 0, slots: ["09:00", "16:00"], freeCancelHoursBefore: 24, cancelRefundPct: 50 },
  { id: "TO-MCR", city: "GOI", name: "Mandovi sunset river cruise", duration: "1h", start: "18:00", price: 900, tags: ["couple", "family", "food"], supplier: "River Princess Cruises", freeChangeHoursBefore: 6, changeFee: 0, slots: ["18:00", "19:15"], freeCancelHoursBefore: 12, cancelRefundPct: 50 },
  { id: "TO-GIS", city: "GOI", name: "Grand Island snorkelling and dolphin trip", duration: "6h", start: "08:30", price: 2200, tags: ["beach", "adventure", "kids"], supplier: "Coastal Dives", freeChangeHoursBefore: 24, changeFee: 200, slots: ["08:30"], freeCancelHoursBefore: 24, cancelRefundPct: 50 },
  { id: "TO-SPC", city: "GOI", name: "Spice plantation tour with Goan lunch", duration: "5h", start: "10:00", price: 1800, tags: ["food", "culture", "family"], supplier: "Sahakari Spice Farm", freeChangeHoursBefore: 24, changeFee: 0, slots: ["10:00"], freeCancelHoursBefore: 24, cancelRefundPct: 50 },
  { id: "TO-FTR", city: "GOI", name: "Goan food trail in Panjim", duration: "3h", start: "18:30", price: 2100, tags: ["food", "couple"], supplier: "Goa Food Walks", freeChangeHoursBefore: 12, changeFee: 150, slots: ["18:30"], freeCancelHoursBefore: 24, cancelRefundPct: 50 },
];

export const CHILD_FLIGHT = 0.75;
export const CHILD_TOUR = 0.7;

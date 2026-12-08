// Mock TBO-style inventory. All names, prices and policies are sample data for the demo.
export const CITIES = {
  DXB: { code: "DXB", name: "Dubai", country: "UAE", tz: "+04:00" },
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
export const ORIGINS = Object.keys(CITIES).filter((c) => c !== "DXB");

// Flight prices are per adult, return, INR. Child = 75%.
export const FLIGHTS = [
  { id: "FL-EK511", airline: "Emirates", flightNo: "EK 511", from: "BOM", to: "DXB", dep: "12:05", arr: "14:30", returnNo: "EK 500", returnDep: "21:45", returnArr: "02:20+1", price: 38500, baggage: "30 kg", refundable: true },
  { id: "FL-6E1451", airline: "IndiGo", flightNo: "6E 1451", from: "BOM", to: "DXB", dep: "05:40", arr: "07:30", returnNo: "6E 1452", returnDep: "09:15", returnArr: "14:00", price: 24900, baggage: "20 kg", refundable: false },
  { id: "FL-AI983", airline: "Air India", flightNo: "AI 983", from: "BOM", to: "DXB", dep: "18:10", arr: "20:05", returnNo: "AI 984", returnDep: "21:40", returnArr: "02:30+1", price: 29800, baggage: "25 kg", refundable: true },
  { id: "FL-EK513", airline: "Emirates", flightNo: "EK 513", from: "DEL", to: "DXB", dep: "10:15", arr: "12:45", returnNo: "EK 512", returnDep: "22:10", returnArr: "03:20+1", price: 36900, baggage: "30 kg", refundable: true },
  { id: "FL-6E25", airline: "IndiGo", flightNo: "6E 25", from: "DEL", to: "DXB", dep: "07:05", arr: "09:20", returnNo: "6E 26", returnDep: "10:45", returnArr: "15:50", price: 23600, baggage: "20 kg", refundable: false },
  { id: "FL-EK539", airline: "Emirates", flightNo: "EK 539", from: "AMD", to: "DXB", dep: "04:35", arr: "06:40", returnNo: "EK 538", returnDep: "22:05", returnArr: "02:35+1", price: 34900, baggage: "30 kg", refundable: true },
  { id: "FL-6E1477", airline: "IndiGo", flightNo: "6E 1477", from: "AMD", to: "DXB", dep: "11:20", arr: "13:15", returnNo: "6E 1478", returnDep: "14:30", returnArr: "18:55", price: 22400, baggage: "20 kg", refundable: false },
  { id: "FL-EK529", airline: "Emirates", flightNo: "EK 529", from: "HYD", to: "DXB", dep: "09:50", arr: "12:20", returnNo: "EK 528", returnDep: "21:50", returnArr: "03:00+1", price: 36200, baggage: "30 kg", refundable: true },
  { id: "FL-6E1441", airline: "IndiGo", flightNo: "6E 1441", from: "HYD", to: "DXB", dep: "06:10", arr: "08:35", returnNo: "6E 1442", returnDep: "10:00", returnArr: "15:20", price: 23100, baggage: "20 kg", refundable: false },
  { id: "FL-EK543", airline: "Emirates", flightNo: "EK 543", from: "MAA", to: "DXB", dep: "09:45", arr: "12:40", returnNo: "EK 542", returnDep: "21:35", returnArr: "03:05+1", price: 37400, baggage: "30 kg", refundable: true },
  { id: "FL-EK573", airline: "Emirates", flightNo: "EK 573", from: "CCU", to: "DXB", dep: "09:30", arr: "13:05", returnNo: "EK 572", returnDep: "21:55", returnArr: "04:30+1", price: 39800, baggage: "30 kg", refundable: true },
  { id: "FL-6E1485", airline: "IndiGo", flightNo: "6E 1485", from: "PNQ", to: "DXB", dep: "10:40", arr: "12:35", returnNo: "6E 1486", returnDep: "13:50", returnArr: "18:30", price: 23800, baggage: "20 kg", refundable: false },
  { id: "FL-EK531", airline: "Emirates", flightNo: "EK 531", from: "COK", to: "DXB", dep: "10:05", arr: "12:55", returnNo: "EK 530", returnDep: "21:30", returnArr: "03:15+1", price: 33600, baggage: "30 kg", refundable: true },
  { id: "FL-6E1465", airline: "IndiGo", flightNo: "6E 1465", from: "JAI", to: "DXB", dep: "08:30", arr: "10:40", returnNo: "6E 1466", returnDep: "12:00", returnArr: "17:10", price: 24600, baggage: "20 kg", refundable: false },
  { id: "FL-6E1431", airline: "IndiGo", flightNo: "6E 1431", from: "LKO", to: "DXB", dep: "07:15", arr: "09:55", returnNo: "6E 1432", returnDep: "11:15", returnArr: "17:00", price: 25200, baggage: "20 kg", refundable: false },
  { id: "FL-EK565", airline: "Emirates", flightNo: "EK 565", from: "BLR", to: "DXB", dep: "10:00", arr: "12:40", returnNo: "EK 564", returnDep: "21:25", returnArr: "02:55+1", price: 37800, baggage: "30 kg", refundable: true },
];

// Hotel prices are per room per night, INR. One room fits 2 adults + 2 children.
export const HOTELS = [
  { id: "HT-ATL", name: "Atlantis The Palm", area: "Palm Jumeirah", stars: 5, price: 42000, tags: ["family", "beach", "waterpark", "luxury"], cancel: "Free cancellation until 3 days before", checkIn: "15:00", supplier: "Supplier A" },
  { id: "HT-JBR", name: "Rove La Mer Beach", area: "Jumeirah", stars: 3, price: 9800, tags: ["family", "beach", "budget"], cancel: "Free cancellation until 24h before", checkIn: "15:00", supplier: "Supplier B" },
  { id: "HT-CRK", name: "Hyatt Regency Creek Heights", area: "Dubai Creek", stars: 5, price: 15600, tags: ["family", "city", "value"], cancel: "Free cancellation until 48h before", checkIn: "14:00", supplier: "Supplier C" },
  { id: "HT-DTN", name: "Address Downtown", area: "Downtown", stars: 5, price: 31500, tags: ["city", "shopping", "luxury", "couple"], cancel: "Non-refundable", checkIn: "15:00", supplier: "Supplier A" },
  { id: "HT-MRN", name: "Marina Byblos Hotel", area: "Dubai Marina", stars: 4, price: 11200, tags: ["city", "beach", "value", "couple"], cancel: "Free cancellation until 24h before", checkIn: "14:00", supplier: "Supplier D" },
];

// Transfers: price per vehicle, one way. Policy drives what Trip Shield can change.
export const TRANSFERS = [
  { id: "TR-SED", name: "Private sedan, airport to hotel", seats: 3, price: 3200, supplier: "Desert Wheels", tracksFlights: false, retimeFee: 0, retimeNoticeMins: 60, waitFeePerHour: 900 },
  { id: "TR-VAN", name: "Private van, airport to hotel", seats: 7, price: 4600, supplier: "Desert Wheels", tracksFlights: false, retimeFee: 0, retimeNoticeMins: 60, waitFeePerHour: 1200 },
  { id: "TR-SHR", name: "Shared shuttle, airport to hotel", seats: 40, price: 1100, supplier: "CityLink", tracksFlights: true, retimeFee: 0, retimeNoticeMins: 0, waitFeePerHour: 0, perPerson: true },
];

// Tours: price per person (child 70%). Change rules matter for disruptions.
export const TOURS = [
  { id: "TO-SAF", name: "Evening desert safari with BBQ dinner", duration: "6h", start: "15:30", price: 4200, tags: ["adventure", "family", "food"], supplier: "Sand Trails", freeChangeHoursBefore: 2, changeFee: 0, slots: ["15:30"], dailyAvailability: { 1: 6, 2: 14, 3: 20, 4: 20 } },
  { id: "TO-BRJ", name: "Burj Khalifa At the Top (124/125)", duration: "1.5h", start: "16:30", price: 3600, tags: ["city", "family", "iconic"], supplier: "Emaar Attractions", freeChangeHoursBefore: 24, changeFee: 450, slots: ["10:00", "16:30", "19:00"] },
  { id: "TO-AQV", name: "Aquaventure Waterpark day pass", duration: "full day", start: "10:00", price: 6900, tags: ["waterpark", "family", "kids"], supplier: "Atlantis Leisure", freeChangeHoursBefore: 24, changeFee: 0, slots: ["10:00"] },
  { id: "TO-DHW", name: "Dhow cruise dinner, Marina", duration: "2h", start: "20:00", price: 3100, tags: ["food", "couple", "family"], supplier: "Blue Dhow", freeChangeHoursBefore: 12, changeFee: 300, slots: ["20:00"] },
  { id: "TO-MRL", name: "Miracle Garden and Global Village", duration: "6h", start: "14:00", price: 2900, tags: ["family", "kids", "shopping"], supplier: "City Tours LLC", freeChangeHoursBefore: 24, changeFee: 250, slots: ["14:00"] },
  { id: "TO-ABU", name: "Abu Dhabi day trip with Grand Mosque", duration: "10h", start: "08:00", price: 5200, tags: ["culture", "iconic"], supplier: "City Tours LLC", freeChangeHoursBefore: 24, changeFee: 500, slots: ["08:00"] },
  { id: "TO-MUS", name: "Museum of the Future", duration: "2h", start: "11:00", price: 3500, tags: ["city", "iconic", "kids"], supplier: "MOTF", freeChangeHoursBefore: 24, changeFee: 0, slots: ["11:00", "15:00", "18:00"] },
];

export const CHILD_FLIGHT = 0.75;
export const CHILD_TOUR = 0.7;

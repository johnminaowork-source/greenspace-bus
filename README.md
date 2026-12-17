# Greenspace Bus (demo)

See incoming buses, pay the fare in the app, and board with a QR ticket the conductor scans.
Demo route: Cebu South Bus Terminal – Bato via Oslob and Santander, along Natalio Bacalso Avenue (about 140 km). The fleet is based at the Bato terminal; each bus type runs about every 30 km in each direction (32 buses), at an average 48 km/h including stops. Buses queue at each terminal for about 2 hours, so 3–4 of each type are boarding at once, leaving one after another.

Open `index.html` through any web server (tickets use the browser's crypto, which needs `https` or `localhost`).
Three views, switched at the top: **Passenger**, **Conductor** and **Operator**.

**Passenger:** search or pin your pick-up (or use your location) and choose where you're going. Only then do buses
appear: the ones heading your way, on a street map and in a list, with Aircon / Ordinary tabs. No bus numbers are shown.
**Pay for this trip** opens a payment page (passenger type, exact fare by distance, credit). You get a QR ticket for the
trip ("Your ticket from Oslob to Cebu City is paid"), valid on any bus of that type going your way for 24 hours. When
the conductor scans it, the ticket shows **Ticket confirmed · Bus 2415 · Enjoy the ride!** Not used within 24 hours? The
full amount becomes credit and comes off the next trip. Rate the ride after you arrive.

At the Cebu South Bus Terminal or the Bato terminal, the list shows the buses boarding now (leaving time, bus number,
bay, seats), for information only. **Buy a Ticket** is pinned at the bottom; the payment page has the bus type (Aircon or
Ordinary) and passenger type. No booking fee. **Student** and **Senior / PWD** need an ID first: photo, name, ID number,
school or issuing city, and the date it's valid until (senior citizen IDs can have no expiry). The system checks the
ID first; the 20% discount applies only once it's confirmed and while it's valid, and the conductor's scan shows the ID's
validity. In the demo the check takes about 8 seconds and the ID is kept on the phone.

Pay with GCash, Maya, a card (number, MM/YY, CVC) or a bank (choose from the list). The ticket shows how it was paid.

**Conductor:** scan tickets (checked on the phone, no internet), **Drop-offs** with an alert about 15 minutes before each
stop (10, 15 or 20) and again about 2 minutes or 1 km before, and the on-board count (+1 cash with an optional stop,
−1 got off). In this web demo, alerts work while the Conductor screen is open; the official Android app also alerts with
the phone locked and without internet.

**Operator:** live map of the fleet, passengers on board, app tickets, cash recorded and feedback.

**Reports** (`/reports`, also linked from the Operator view): a dashboard for Ceres, behind an access code. Overview, Money,
Riders, Buses & conductors, and Feedback, for today, 7 days, 30 days, this month or any date range, Aircon and/or Ordinary,
with a CSV download (one row per bus per day). It compares each period with the one before, flags buses whose cash handed
in is more than 2% short of what their recorded passengers should have paid, and shows discounts, unused tickets turned
into credit, and rider reviews. In the demo the history is simulated (the same numbers every time for the same day), and
tickets and ratings made in the demo on the same device are added to today. In the pilot, Ceres staff sign in with their
work email and the numbers come from the ticket database.

What is simulated in the demo:
- **Buses** move from the clock, so every phone shows the same buses. The demo runs 10× faster by default; **Real time** switches to real speed.
- **Weak signal** between Alcoy and Boljoon: the app shows where a bus was last seen and estimates where it is now.
- **Payments** (no money is charged) and **sample fares**. The pilot uses the operator's fare matrix.
- **Ticket confirmation and credit** live on the phone in this demo, so the passenger's screen updates when the ticket is
  scanned on the same phone. In the pilot, the server sends the confirmation to the passenger's phone and keeps the credit.
  The ticket page has a demo-only button to skip 24 hours.
- **Place positions** for searching are approximate. The official app uses a full address search.
- **Ticket signing** uses a key in the page. In the real system, the server signs tickets and conductors' phones only verify them.

The route (`route.js`) was traced from OpenStreetMap road data (via OSRM) and simplified to within about 6 m.
The street map uses OpenStreetMap tiles, free for a demo with credit; the official app should use a paid map service.

Offline: the app is cached on the phone (sw.js). Tickets are signed QR codes, so the conductor's phone checks them
with no internet and remembers used tickets.

Third-party code in `vendor/`: Leaflet (BSD-2-Clause), qrcode-generator (MIT), jsQR (Apache-2.0).

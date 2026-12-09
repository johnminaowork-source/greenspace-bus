# Greenspace Bus (demo)

See incoming buses, pay the fare in the app, and board with a QR ticket the conductor scans.
Demo route: Cebu South Bus Terminal – Carcar.

Open `index.html` through any web server (tickets use the browser's crypto, which needs `https` or `localhost`).
Three views, switched at the top: **Passenger**, **Conductor** and **Operator**.

What is simulated in the demo:
- **Buses** move from the clock, so every phone shows the same buses. **Speed up ×10** speeds them up on that phone.
- **Weak signal** between Naga and San Fernando: the app shows where a bus was last seen and estimates where it is now.
- **Payments** (no money is charged) and **sample fares**. The pilot uses the operator's fare matrix.
- **Ticket signing** uses a key in the page. In the real system, the server signs tickets and conductors' phones only verify them.

Offline: the app is cached on the phone (sw.js). Tickets are signed QR codes, so the conductor's phone checks them
with no internet and remembers used tickets.

Third-party code in `vendor/`: qrcode-generator (MIT), jsQR (Apache-2.0).

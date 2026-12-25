# Kiyori Atelier · Kyoto
A multilingual cultural-experience business concept: Japanese, English, German, French, Simplified Chinese, Korean and Spanish. The complete customer experience is localized, with language preference persistence, Japan-time booking dates, JPY currency formatting, calendar availability, booking reference/cancellation key and a staff check-in workspace.

## Run
Python 3.10+ (standard library only, plus system timezone data). `python app.py` → http://127.0.0.1:8080/. A random staff password is printed in the local terminal, or provide KIYORI_STAFF_PASSWORD. Optional KIYORI_DB and PORT. Use the browser-local public version by serving public/ with `python -m http.server 4173 --directory public`. The public edition is a functional single-browser simulation, not a shared server. It stores only sample records in the browser. The local edition uses SQLite transactions, server-authoritative price and capacity, request idempotency, cancellation credentials and authenticated staff access.

## API
- GET /api/availability?experience=tea&date=YYYY-MM-DD
- POST /api/bookings (experience, date, slot, guests, name, requestId)
- POST /api/cancel (reference, key)
- GET /api/staff (Bearer staff password)
- POST /api/staff/checkin (reference, Bearer staff password)

All reservations are fictional and no money is collected. This sample is not connected to real shops. Staff auth is suited to loopback development only; for production add HTTPS, user/role management, session expiration, rate limits, migrations, encrypted secret storage, privacy/retention rules, and deployment monitoring. Local cancellation credentials are kept private in the demo database to support idempotent replay. Public browser persistence is not an atomic multi-user database.

## Tests
`python -m unittest discover -s tests -v`. `node --check public/app.js`. The translation source is translation.tsv; public/locales.js is generated from it. Images are original generated editorial concept photography, not photos of a real business. This is an independent AI-assisted portfolio sample, not paid client work.

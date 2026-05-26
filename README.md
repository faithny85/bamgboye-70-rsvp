# Bamgboye 70 — RSVP App

A simple, elegant RSVP application for Mr & Mrs Bamgboye's 70th birthday celebration (aka Baba Alas & Mama Yem).

## Features

- Luxurious gold-on-blue-purple themed invitation
- No login required for guests to RSVP
- Multi-step form with **Back** navigation on every page
- Collects First Name, Last Name, Email, Mobile Number
- **Name and Email are mandatory**
- Add multiple additional guests:
  - **Under 15 yrs** — Full Name only
  - **16 yrs & above** — Full Name + Email + Mobile Number
- Records IP address, user agent and referrer for each RSVP
- Shareable customised invitations (WhatsApp, Email, Copy Link, Native Share)
  - Shared links carry the sender's name as "Invited by …"
- Privacy/disclaimer notice on the details page
- Admin dashboard at `/admin` with:
  - Stats (RSVPs, additional guests, total attendees)
  - Tabular view of all entries with guest breakdown
  - **Excel (.xlsx) download** of all data

## Quick Start

```powershell
cd rsvp-app
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Then open:
- Invitation:  http://localhost:8000/
- Admin:       http://localhost:8000/admin

### Admin Password

Default password is `bamgboye70`. Override it via environment variable:

```powershell
$env:ADMIN_PASSWORD = "your-secret-here"
uvicorn main:app --port 8000
```

## Customising the Event

Edit `public/index.html` and update these spans:

```html
<p><strong>Date:</strong>       <span id="event-date">To Be Announced</span></p>
<p><strong>Venue:</strong>      <span id="event-venue">To Be Announced</span></p>
<p><strong>Dress Code:</strong> <span id="event-dress">Elegant Formal</span></p>
```

## Data Storage

- SQLite database at `rsvp.db` (auto-created)
- Two tables: `rsvps` and `guests`
- Override the DB path with `DB_PATH` environment variable

## Deploying

Any Python host that runs FastAPI/uvicorn will work (Railway, Render, Fly.io, etc.).
Make sure `ADMIN_PASSWORD` is set in production. Mount a persistent volume for `rsvp.db`
or swap SQLite for Postgres if you expect heavy traffic.

## File Structure

```
rsvp-app/
├── main.py              FastAPI server + SQLite + XLSX export
├── requirements.txt
├── public/
│   ├── index.html       Invitation + multi-step RSVP form
│   ├── admin.html       Admin dashboard
│   ├── styles.css       Luxurious gold-on-blue-purple theme
│   ├── app.js           RSVP flow logic
│   └── admin.js         Admin dashboard logic
└── rsvp.db              (auto-created on first run)
```

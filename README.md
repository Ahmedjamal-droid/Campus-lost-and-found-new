# Campus Lost & Found System

ICT Semester Project, Section A, submitted to Abdul Wahab.
Made by Ahmed Jamal (BSEE-26073) and Yahya Sarwar (BSEE-26013).

A simple website where students report lost or found items, search the reports, and
contact the administrator to claim an item. The administrator reviews, edits, removes
reports and marks items as Returned.

## Run it
No installation needed. Open `index.html` in a modern browser (Chrome, Edge, Firefox).
You can also host it free with GitHub Pages (Settings > Pages > deploy from `main` branch).

## Pages
| File | What it does |
|---|---|
| `index.html` | Homepage, live stats, latest reports |
| `browse.html` | Search by name, filter by type, category, status; "My reports" |
| `report.html` | Lost / Found report form with validation and optional photo |
| `item.html` | Full details, status, and claim message to the administrator |
| `login.html` | Student sign up and sign in |
| `admin.html` | Approve, edit, remove, change status, read claims |

## Admin demo login
Username `admin`, password `admin123` (change it in `js/app.js` for real use).

## Tech
HTML, CSS, vanilla JavaScript. Two storage modes:
- **Online database:** Firebase Firestore. Everyone shares the same reports. Setup: see `FIREBASE_SETUP.md`.
- **Browser storage (default demo):** `localStorage`, used when `js/firebase-config.js` is empty.

## Limitations
- In browser-storage mode, data is per browser. Use the Firebase mode so all computers share data.
- Admin login is checked in the browser, so it is not real security.
  A final version would use PHP/Python with MySQL/SQLite.

# Namma Seva — Backend API

REST API for the Namma Seva citizen super-app. It stores citizen profiles (name, **phone number**, household details, consent), civic complaints (Civic Lens), the officer console data, and LPG / ration service requests in **MongoDB Atlas**.

**Stack:** Node.js 20+ · Express 4 · Mongoose 8 · MongoDB Atlas · dotenv · helmet · cors · express-rate-limit

> The frontend is the existing React/Vite app in the repository root. It was **not** redesigned: only its service adapters, store and a few form handlers were connected to this API (see "Frontend integration" below).

---

## 1. Folder structure

```
namma_seva-main/
├── src/                     ← existing React frontend (unchanged UI)
├── .env.development         ← frontend: points the UI at this API (public values only)
└── backend/
    ├── package.json
    ├── .env.example         ← copy to .env and add your Atlas connection string
    ├── scripts/check-db.js  ← `npm run db:check` verifies the Atlas connection
    ├── src/
    │   ├── server.js        ← connects to MongoDB, builds indexes, starts Express
    │   ├── app.js           ← helmet, CORS, JSON parser, rate limiting, routes
    │   ├── config/          ← env loading + Mongoose connection
    │   ├── models/          ← Citizen, Grievance, ServiceRequest, Counter
    │   ├── validators/      ← allowlist validation for every request
    │   ├── controllers/     ← request handlers
    │   ├── routes/          ← URL → controller mapping
    │   ├── middleware/      ← error handler, 404, rate limiters
    │   ├── services/        ← officer statistics
    │   └── utils/           ← ApiError, phone normaliser, helpers
    └── test/                ← unit tests (validation, phone, statistics)
```

---

## 2. One-time MongoDB Atlas setup

1. Create a free account and a free **M0 cluster** at <https://cloud.mongodb.com>.
2. **Database Access → Add New Database User.** Choose a username and a password. Prefer letters and digits; if the password contains `@ : / ? # %` you must URL-encode it in the connection string.
3. **Network Access → Add IP Address.** Add your current IP. (`0.0.0.0/0` allows everyone — acceptable only for short-lived testing.)
4. **Database → Connect → Drivers.** Copy the `mongodb+srv://…` connection string.
5. Insert the database name **`namma_seva`** after the host, before the `?`:

   ```
   mongodb+srv://<db_user>:<db_password>@cluster0.xxxxx.mongodb.net/namma_seva?retryWrites=true&w=majority
   ```

Collections (`citizens`, `grievances`, `servicerequests`, `counters`) are created automatically on first use.

---

## 3. Install and run

Requirements: **Node.js 20 or newer** and npm.

```bash
cd backend
npm install
cp .env.example .env        # Windows: copy .env.example .env
# edit backend/.env and paste your MONGODB_URI
npm run db:check            # prints "OK: connected to MongoDB ..." when Atlas is reachable
npm run dev                 # development (auto-restart)   -> http://localhost:5000/api
# npm start                 # plain start (production)
```

In a **second terminal**, start the frontend from the repository root:

```bash
npm install
npm run dev                 # http://localhost:5173
```

`.env.development` (repo root) already sets `VITE_API_BASE_URL=http://localhost:5000/api` and `VITE_USE_MOCK_API=false`, so the UI talks to this API automatically.

### Verify the database connection

```bash
curl http://localhost:5000/api/health
```

A healthy response contains `"database":"connected"`. If it says `degraded` / `disconnected`, the API is up but MongoDB is not reachable — run `npm run db:check` for a hint.

After submitting the onboarding form in the UI, open **Atlas → Browse Collections → namma_seva → citizens** and you will see the saved document, with `phone` stored as a string.

---

## 4. Environment variables (`backend/.env`)

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `MONGODB_URI` | **yes** | — | Atlas connection string (includes the database name). **Secret.** |
| `PORT` | no | `5000` | Port the API listens on. |
| `NODE_ENV` | no | `development` | Set `production` to hide internal error details. |
| `CORS_ORIGINS` | no | `http://localhost:5173` | Comma-separated frontend origins allowed to call the API. |
| `TRUST_PROXY` | no | `0` | Set `1` behind a reverse proxy/PaaS so rate limiting sees real client IPs. |
| `LPG_REFILL_PRICE` | no | `905` | Amount recorded on a simulated LPG booking (INR). |

`backend/.env` is git-ignored. Credentials exist **only** here — never in frontend code or `VITE_*` variables (those are bundled into the browser).

Frontend variables (repo root `.env.development` / `.env.example`): `VITE_API_BASE_URL`, `VITE_USE_MOCK_API`. To return to the original offline demo set `VITE_USE_MOCK_API=true`. For a **production build**, set both variables in your hosting environment, because `.env.development` is only read by `npm run dev`.

---

## 5. API reference

Base URL: `http://localhost:5000/api`. Every response is JSON:

```jsonc
{ "success": true,  "message": "…", "data": { … } }
{ "success": false, "message": "…", "errors": [{ "field": "phone", "message": "…" }] }
```

| Method | Path | Purpose | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/health` | API + database status | 200 | 503 db down |
| POST | `/citizens` | Save onboarding details (name, phone, …) | 201 | 400 invalid · **409 phone already registered** |
| GET | `/citizens/:id` | Read a saved profile | 200 | 400 · 404 |
| PATCH | `/citizens/:id` | Update profile fields | 200 | 400 · 404 · 409 |
| POST | `/grievances` | Submit a civic complaint | 201 (200 if replayed) | 400 · 404 |
| GET | `/grievances` | List complaints. Filters: `citizenId`, `status`, `category`, `limit` | 200 | 400 |
| GET | `/grievances/stats` | Officer dashboard aggregates | 200 | — |
| GET | `/grievances/:id` | One complaint | 200 | 400 · 404 |
| PATCH | `/grievances/:id/status` | Officer update, or citizen confirm/reopen | 200 | 400 · 404 · 409 |
| POST | `/utilities/lpg/bookings` | Simulated LPG booking | 201 | 400 · 404 |
| POST | `/utilities/ration/issues` | Report a ration issue | 201 | 400 · 404 |
| GET | `/utilities/requests?citizenId=` | A citizen's saved requests | 200 | 400 |

Example — save a profile:

```bash
curl -X POST http://localhost:5000/api/citizens \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Kavitha Raman",
    "phone": "+91 98765 43210",
    "age": 34, "gender": "female",
    "state": "Tamil Nadu", "district": "Madurai",
    "language": "en",
    "consent": { "dataUseAccepted": true }
  }'
```

The phone number is normalised to the 10-digit string `"9876543210"` and stored as a **String**. Posting the same number again returns `409` with *"This mobile number is already registered."*

### Duplicate-submission protection

* **Profiles:** a unique database index on `phone`, plus a friendly pre-check. The UI also disables the submit button while saving.
* **Complaints and service requests:** the frontend sends a one-time `clientRequestId`. If the same request is received twice (double-click, network retry) the server returns the **original** record instead of creating a second one. This is enforced by a unique partial index, so it also holds under concurrent requests.

### Validation and security

* Every request body, query string and id is validated against an **allowlist**: unknown fields are dropped, wrong types are rejected (a phone sent as a number, or an object like `{"$ne": ""}`, is refused), so NoSQL operator injection cannot reach MongoDB.
* Strings are trimmed and stripped of control characters; lengths, enums, ranges and image types are checked (photos must be JPEG/PNG/WebP, ≤ ~1.1 MB).
* `helmet` security headers, strict **CORS allowlist**, 2 MB body limit, and three rate limiters (global, write, and registration).
* Error responses never contain stack traces in production; the database URI is never logged.

---

## 6. Frontend integration (what changed in `src/`)

The UI, CSS, layout, images and routes are untouched. The existing service layer (`src/services`) was designed to be swapped for `fetch`, and that is what was done:

| File | Change |
| --- | --- |
| `src/lib/http.ts` *(new)* | Small `fetch` wrapper: timeouts, readable errors, field errors |
| `src/lib/phone.ts` *(new)* | Phone normaliser identical to the backend's |
| `src/services/citizens.service.ts` *(new)* | `registerCitizen`, `updateCitizenProfile`, `fetchCitizen` |
| `src/services/grievances.service.ts`, `utilities.service.ts` | API branch added at the top of each function; original mock code kept for mock mode |
| `src/store/useAppStore.ts` | Loads complaints/requests from the API; no seed data in API mode; profile save action |
| `src/pages/OnboardingPage.tsx` | **Mobile number field**; submit saves to MongoDB, shows success/error, blocks double submit |
| `src/pages/ProfilePage.tsx` | Mobile number field; save goes to the API |
| `CivicLensPage`, `ServicesPage`, `ActivityPage`, `OfficerComplaintPage` | Show the real error message when the server rejects a request; idempotency key on complaint submit |
| `src/App.tsx` | Syncs data on load, role change and when the tab regains focus |
| `src/types/index.ts`, `src/mocks/citizen.ts` | `phone: string` added to `CitizenProfile` |

A few lines of copy that claimed "everything stays in this browser" now adapt to the mode, so the app never tells users their data is local when it is being saved.

---

## 7. Tests

```bash
cd backend
npm test
```

Runs 24 dependency-free unit tests (phone normalisation, citizen/complaint/service-request validation including injection attempts, officer statistics). They do not need MongoDB.

---

## 8. Known limitations (read before going to production)

1. **No authentication.** The frontend has no login, so citizens are identified only by their profile id, and the officer console and its endpoints are open. Anyone who can reach the API could list complaints or change a status. Before real use, add OTP/phone login (JWT or sessions) for citizens and role-based login for officers, then restrict `GET /citizens/:id`, `GET /grievances` and `PATCH /grievances/:id/status`.
2. **One profile per phone number, with no ownership proof.** Because there is no OTP verification, a number cannot be re-registered from a new browser, and nothing proves the person owns the number they typed. OTP verification fixes both.
3. **Photos are stored inside MongoDB** as base64 (resized by the frontend to ≤ 900 px). Fine for a prototype; use object storage (S3/Cloudinary/GridFS) at scale.
4. **Still local/simulated by design:** the scheme catalogue and eligibility engine, the AI assistant, the AI image analysis, notifications and the action centre. They are not user-submitted data, so they were not moved to the database.
5. The "Explore demo" citizen (`citizen-demo`) has no stored profile, but its complaints and requests are saved to MongoDB like any other.

---

## 9. Troubleshooting

| Symptom | Fix |
| --- | --- |
| `MONGODB_URI is not set` | Create `backend/.env` from `.env.example`. |
| `still contains <placeholders>` | Replace `<db_user>`, `<db_password>`, `<cluster-host>` with real values. |
| `Server selection timed out` / `IP not whitelisted` | Atlas → Network Access → add your current IP. |
| `bad auth` / `Authentication failed` | Wrong user/password; URL-encode special characters in the password. |
| `ENOTFOUND` / `querySrv` | Wrong cluster host, or no internet/DNS access. |
| Browser shows "Could not reach the Namma Seva server" | Backend not running, or wrong `VITE_API_BASE_URL`. |
| Browser console shows a CORS error | Add the frontend's exact origin (scheme + host + port) to `CORS_ORIGINS` and restart the API. |
| "This mobile number is already registered" while testing | That number is saved. Use another number, or delete the document in Atlas → `citizens`. |

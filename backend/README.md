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
    │   ├── data/            ← scheme catalogue seeded into MongoDB
    │   ├── models/          ← Citizen, Scheme, Grievance, ServiceRequest, Counter
    │   ├── validators/      ← allowlist validation for every request
    │   ├── controllers/     ← request handlers
    │   ├── routes/          ← URL → controller mapping
    │   ├── middleware/      ← error handler, 404, rate limiters
    │   ├── services/        ← AI inference, scheme ranking, eligibility, statistics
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

The UI uses this API by default (`VITE_API_MODE` defaults to `live`) and calls `/api`, which the Vite dev server proxies to port 5000.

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
| `AUTH_TOKEN_SECRET` | **production** | random per run | Signs session tokens and keys OTP hashes. Must be 32+ characters in production. |
| `AUTH_TOKEN_TTL_MINUTES` | no | `720` | Session lifetime in minutes (12 hours). |
| `OFFICER_SIGNUP_CODE` | no | — | Access code required to self-register an officer account. Empty closes officer sign-up. |
| `OTP_DEV_ECHO` | no | `true` outside production | Return the OTP in the API response so the flow can be tested without SMS. |
| `AUTH_RATE_LIMIT_MAX` / `OTP_RATE_LIMIT_MAX` | no | `10` / `5` | Attempts per 15 minutes for sign-in and OTP routes. |
| `ADAPTION_INFERENCE_URL` | no | — | External AI endpoint (`POST { input, instructions }` → `{ output_text }`). Empty disables external AI. **Server secret.** |
| `AI_ENABLED` | no | `true` | Set `false` to stop every external AI call without removing the URL. |
| `AI_TIMEOUT_MS` | no | `12000` | Timeout for one inference call (maximum 30000). |
| `AI_RATE_LIMIT_MAX` | no | `20` | AI requests per IP per 15 minutes. |

`backend/.env` is git-ignored. Credentials exist **only** here — never in frontend code or `VITE_*` variables (those are bundled into the browser).

Frontend variables (repo root `.env.local` / `.env.example`): `VITE_API_MODE` (`live` by default; `local` for the offline demo) and `VITE_API_BASE_URL`. For a **production build** set both in the hosting environment, because `.env*` files are git-ignored. Point `VITE_API_BASE_URL` at the deployed API, for example `https://your-api.example.com/api`, and add the frontend origin to `CORS_ORIGINS` in `backend/.env`.

---

## 5. API reference

Base URL: `http://localhost:5000/api`. Every response is JSON:

```jsonc
{ "success": true,  "message": "…", "data": { … } }
{ "success": false, "message": "…", "errors": [{ "field": "phone", "message": "…" }] }
```

**Every route except `/health` and the `/auth/*` entry points needs `Authorization: Bearer <token>`.**

| Method | Path | Purpose | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/health` | API + database status | 200 | 503 db down |
| POST | `/auth/register` | Create a citizen account (officer needs `officerCode`) | 201 | 400 · 409 · 403 |
| POST | `/auth/login` | Email/phone + password, returns a token | 200 | 400 · 401 · 429 |
| POST | `/auth/otp/request` | Create a phone OTP challenge | 201 | 400 · 404 · 429 |
| POST | `/auth/otp/verify` | Exchange the OTP for a token | 200 | 400 · 401 · 429 |
| GET | `/auth/me` | Read the session user | 200 | 401 |
| POST | `/auth/logout` | Revoke every issued token | 200 | 401 |
| POST | `/citizens` | Save onboarding details (name, phone, …) | 201 | 400 · 403 · **409 phone already registered** |
| GET | `/citizens/:id` | Read a saved profile | 200 | 400 · 404 |
| PATCH | `/citizens/:id` | Update profile fields | 200 | 400 · 404 · 409 |
| POST | `/grievances` | Submit a civic complaint | 201 (200 if replayed) | 400 · 404 |
| GET | `/grievances` | List complaints. Filters: `citizenId`, `status`, `category`, `limit` | 200 | 400 |
| GET | `/grievances/stats` | Officer dashboard aggregates | 200 | — |
| GET | `/grievances/:id` | One complaint | 200 | 400 · 404 |
| PATCH | `/grievances/:id/status` | Officer update, or citizen confirm/reopen | 200 | 400 · 403 · 404 · 409 |
| POST | `/utilities/lpg/bookings` | Simulated LPG booking | 201 | 400 · 404 |
| POST | `/utilities/ration/issues` | Report a ration issue | 201 | 400 · 404 |
| GET | `/utilities/requests?citizenId=` | A citizen's saved requests | 200 | 400 |
| GET | `/schemes` | Public scheme catalogue (filters: `query`, `category`, `domain`) | 200 | — |
| GET | `/schemes/:id` | One catalogue entry | 200 | 404 |
| POST | `/assistant` | Ask Namma Seva. Body: `message`, optional `language`, `documentTypes`; the profile comes from the session | 200 | 400 · 401 · 404 · 429 |
| GET | `/recommendations` | Ranked schemes and the next best action for the session's citizen | 200 | 401 · 404 · 429 |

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

### Authentication and authorisation

* Accounts live in `accounts`. Passwords are hashed with **scrypt** (random 16-byte salt, 64-byte key) and compared in constant time. `passwordHash` is `select: false` and is stripped from JSON.
* Sign-in returns an HS256 token (12 hours) carrying the account id, role, linked citizen id and a token version. `logout` increments the version, so old tokens stop working immediately.
* Five failed passwords lock the account for 15 minutes; sign-in and OTP routes are rate limited separately.
* **Role checks read the stored account role**, never the request body:
  * a citizen can only create, read or change their **own** profile, complaints and service requests;
  * a citizen can only set `resolved` (confirm) or `in-progress` (reopen) on their own complaint;
  * only an `officer` account can list the whole queue, read `/grievances/stats` or move a complaint to any status;
  * officer accounts cannot file citizen complaints, and citizens cannot book services for another profile.
* **Phone and household data:** the owner sees their full profile. An officer sees the operational fields only — the number is masked (`+91 ******3210`) unless the citizen allowed `consent.shareWithOfficer`, and household, consent and accessibility settings are never returned to an officer. Complaint records carry the citizen name but no phone number.
* OTP codes are stored as an HMAC hash, expire after 5 minutes and allow 5 attempts. The challenge is removed by a TTL index.

### AI inference (`src/services/ai.js`)

* `ADAPTION_INFERENCE_URL` is called with native `fetch` and the exact contract `POST { input, instructions }` → `{ output_text }`. No key is sent and no SDK is added.
* One call is capped by `AI_TIMEOUT_MS`; non-2xx responses, missing `output_text` and invalid JSON are rejected.
* Prompts contain the signed-in citizen's own profile (age, gender, state, district, household ranges, document **types**) and shortlisted catalogue entries only. Names, phones, email, passwords, document contents and Aadhaar numbers never leave the server, and Aadhaar-like or phone-like groups in the question are redacted.
* Model output is parsed as JSON, length-limited, stripped of URLs and reduced to text. Scheme ids are checked against the catalogue; eligibility statuses and card links always come from stored data and verified rules.
* Any failure — disabled, no URL, timeout, network error, malformed answer — returns the deterministic rule-based answer instead. The frontend adds a second fallback to its bundled engine if the API itself is unreachable.
* Each fallback writes its exact reason to the server log: `disabled`, `empty-shortlist`, `network`, `timeout`, `invalid-json`, `missing-reply` or `language-mismatch`.
* `src/services/query.js` maps English, Tamil and Tanglish words to scheme domains (agriculture, education, pension, health, housing, cooking gas, employment). A domain question is shortlisted from that domain only; when the catalogue has nothing for it, the reply says so and shows no unrelated scheme. A vague benefit question is still sent to the model with the profile shortlist.
* AI routes are session-protected and limited by `AI_RATE_LIMIT_MAX` per IP per 15 minutes. Dashboard plans are cached for 3 minutes per citizen.

### Seeding a fresh database

```bash
npm run seed                            # backend folder, uses backend/.env
# npm --prefix backend run seed         # from the repository root
```

Creates, idempotently: the sample citizen profile and account, the sample officer account, four complaints, two service requests and the scheme catalogue. Passwords come from `SEED_CITIZEN_PASSWORD` / `SEED_OFFICER_PASSWORD`, and existing accounts are not changed unless `SEED_RESET_PASSWORDS=true`. Re-running updates changed scheme entries.

### Duplicate-submission protection

* **Profiles:** a unique database index on `phone`, plus a friendly pre-check. The UI also disables the submit button while saving.
* **Complaints and service requests:** the frontend sends a one-time `clientRequestId`. If the same request is received twice (double-click, network retry) the server returns the **original** record instead of creating a second one. This is enforced by a unique partial index, so it also holds under concurrent requests.

### Validation and security

* Every request body, query string and id is validated against an **allowlist**: unknown fields are dropped, wrong types are rejected (a phone sent as a number, or an object like `{"$ne": ""}`, is refused), so NoSQL operator injection cannot reach MongoDB.
* Strings are trimmed and stripped of control characters; lengths, enums, ranges and image types are checked (photos must be JPEG/PNG/WebP, ≤ ~1.1 MB).
* `helmet` security headers, strict **CORS allowlist**, 2 MB body limit, and four rate limiters (global, write, AI, registration).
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

Runs 87 dependency-free tests: phone normalisation, password hashing, token signing/expiry/tamper rejection, OTP hashing, auth validation, citizen/complaint/service-request validation including injection attempts, officer statistics, the AI text guards, the rule-based recommendation fallback, multilingual query and domain detection (English, Tamil, Tanglish), domain-only shortlists and clarification questions, every fallback reason against a local stub, and the full inference path (contract, scheme-id validation, PII removal). They do not need MongoDB or network access.

The authorisation rules were also exercised end-to-end against an in-memory MongoDB during development (register, login, OTP, RBAC, PII masking, logout revocation). That harness needs the optional `mongodb-memory-server` package and is not part of `npm test`.

---

## 8. Known limitations (read before going to production)

1. **SMS gateway must be configured.** Set `SMS_PROVIDER=msg91` or `twilio` plus its credentials to send real codes. With no provider the API creates a real challenge, reports `smsDelivered: false` and never claims a message was sent. `OTP_DEV_ECHO=true` returns the code in development only. Registration requires a verified number when `REQUIRE_PHONE_VERIFICATION` is on (the default in production).
2. **No password reset or email verification.** A forgotten password must be reset by an administrator (`SEED_RESET_PASSWORDS=true` resets the sample accounts only).
3. **Tokens are stateless.** Logout revokes all tokens for the account (version bump). There is no per-device session list and no refresh token, so a session simply ends after `AUTH_TOKEN_TTL_MINUTES`.
4. **Photos are stored inside MongoDB** as base64 (resized by the frontend to ≤ 900 px). Fine for a prototype; use object storage (S3/Cloudinary/GridFS) at scale.
5. **Server-side now:** the scheme catalogue (`schemes` collection, seeded from `src/data/schemes.js`), the deterministic eligibility engine, document metadata and uploaded files, document readiness, and the grounded assistant plus the dashboard plan (both with rule-based fallbacks and conversation records). The UI keeps its bundled copy as an offline fallback. Still local by design: Civic Lens image analysis, notifications and the action centre.
6. **Officer accounts are created by the seed script or an access code.** There is no administrator console for creating or deactivating officers; use MongoDB Atlas or extend `/auth/register`.
7. `citizen-demo` still exists for legacy records, but seeded data links the sample citizen account to a real profile id.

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

# Namma Seva — Citizen Services Platform

**One Platform. One Voice. Every Right.**

Namma Seva is a responsive React frontend for an Indian civic-services platform. One account covers government benefit discovery, document readiness, ration and LPG services, and civic complaint reporting — with a multilingual assistant and a connected municipal officer console.

The app runs in two data modes: **local** (bundled sample data, no server needed) and **live** (the Express + MongoDB API in `backend/`). Authentication is always local — see [section 5](#5-backend-integration).

---

## 1. Quick start

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build
npm run lint
```

Optional environment variables (`.env.local`, see `.env.example`):

```bash
VITE_API_MODE=local             # local (default) | live
VITE_API_BASE_URL=/api          # proxied to http://localhost:5000 in dev
```

### Running with the API

```bash
npm run backend:install         # once
cp backend/.env.example backend/.env   # then add your MongoDB Atlas URI
npm run backend:db:check        # verifies the connection string
npm run backend:dev             # API on http://localhost:5000
```

Then set `VITE_API_MODE=live` in `.env.local` and restart `npm run dev`. The dev server proxies `/api` to port 5000 (see `vite.config.ts`). `npm run backend:test` runs the API test suite, which needs no database.

---

## 2. Sign-in and registration

Two sample accounts are bundled for reviewing both journeys. Both are listed on the sign-in screen and can be filled with one click.

| Role | Email | Mobile | Password | Lands on |
| --- | --- | --- | --- | --- |
| Citizen | `citizen@nammaseva.in` | `9000000001` | `Citizen@123` | `/app/dashboard` |
| Municipal officer | `officer@nammaseva.in` | `9000000002` | `Officer@123` | `/officer` |

You can also create a new account on `/register`. A new citizen is routed through `/onboarding` to complete their profile before the dashboard opens; a new officer goes straight to the console. Registered accounts are stored locally so they can sign in again after a reload. New accounts start with an empty workspace — documents, complaints, services and notifications are only populated for the citizen sample account.

Signing out (sidebar, header menu, or profile page) clears the auth session and the workspace, then returns to `/login`. Every `/app/*` and `/officer/*` route is guarded; signed-out visitors are redirected to the login screen with their destination remembered.

### Auth architecture

```
src/auth/types.ts                 AuthUser, AuthSession, credentials, AuthError
src/auth/validation.ts            shared email/phone/password validation
src/services/auth.service.ts      login, register, logout, requestOTP, verifyOTP, getSession
src/store/useAuthStore.ts         session state + landingPathFor()
src/components/auth/               AuthShell, RequireAuth, RedirectIfAuthenticated
src/auth/useLogout.ts             the single logout path
```

`auth.service.ts` is the only module that knows how credentials are checked:

- `login(credentials)` — email or mobile + password.
- `register(input)` — creates the account, rejects duplicate email/phone.
- `logout()` — clears the persisted session.
- `getSession()` — restores a session on reload.
- `requestOTP(phone)` / `verifyOTP({ challengeId, code })` — clearly typed extension points. They currently reject with `otp-not-configured`; wire them to `POST /auth/otp/request` and `/auth/otp/verify` and the login screen needs no structural change.

Passwords in the local account store are kept as salted SHA-256 digests (with a non-cryptographic fallback when Web Crypto is unavailable). This is a local mock, not a security boundary.

---

## 3. Feature summary

- **Dashboard** — entitlements at a glance, next actions, saved schemes and recent complaints.
- **Schemes** — searchable catalogue, eligible / check-eligibility states, saved schemes, official source links.
- **Documents** — readiness checklist with masked references; no document file is uploaded.
- **Services** — ration card and LPG connection records, cylinder booking, ration issue reporting, request history.
- **Civic Lens** — photo-led complaint filing with deterministic local analysis, timeline and resolution confirmation.
- **Assistant** — bilingual (English / Tamil) guided answers with voice input.
- **Officer console** — queue with filters, complaint detail, status updates, analytics and CSV export.

---

## 4. Project structure

```
src/
  App.tsx         routes and app-level effects
  auth/           auth types, validation, logout hook
  components/     layout, shared UI, auth shell, shadcn-style primitives
  lib/            API config + http client, eligibility engine, i18n, speech, utilities
  locales/        en.json, ta.json
  mocks/          scheme catalogue and the sample account's records
  pages/          citizen, officer and auth screens
  services/       typed adapters (auth, citizens, schemes, documents, grievances, utilities, assistant)
  store/          Zustand auth and workspace stores
  types/          shared domain interfaces
backend/          Express 4 + Mongoose 8 API (see backend/README.md)
```

---

## 5. Backend integration

`backend/` is a self-contained REST API with validation allowlists, CORS restrictions, Helmet, rate limits, idempotent writes and its own test suite. It implements:

| Frontend call | Endpoint |
| --- | --- |
| `registerCitizen()` | `POST /api/citizens` |
| `fetchCitizen(id)` / `updateCitizenProfile(id)` | `GET` / `PATCH /api/citizens/:id` |
| `createGrievance()` | `POST /api/grievances` |
| `listGrievances()` / `getGrievance(id)` | `GET /api/grievances` / `:id` |
| `patchGrievanceStatus()` | `PATCH /api/grievances/:id/status` |
| `getOfficerStats()` | `GET /api/grievances/stats` |
| `bookCylinder()` | `POST /api/utilities/lpg/bookings` |
| `reportRationIssue()` | `POST /api/utilities/ration/issues` |
| `listServiceRequests(id)` | `GET /api/utilities/requests?citizenId=…` |

### Local vs live mode

- `local` (default): services resolve bundled data; the workspace lives in `localStorage`.
- `live`: the adapters above call the API through `src/lib/http.ts`, which unwraps the `{ success, message, data, errors }` envelope and turns `errors` into per-field messages for the onboarding and profile forms.

In live mode the workspace store:

- creates the citizen record on onboarding (`POST /api/citizens`) and stores the returned MongoDB `id`;
- syncs complaints and service requests on sign-in, on account change and when the tab becomes visible again;
- keeps grievances and service requests out of `localStorage`, so officer updates are not masked by stale local copies;
- uses `citizen-demo` for the sample citizen, the only non-ObjectId id the API accepts;
- sends an idempotency key (`clientRequestId`) with each complaint, booking and ration report, so retries cannot create duplicates.

### Not implemented by the API

- **Authentication.** The backend has no `/auth` endpoints, so sign-in, registration and OTP stay in `auth.service.ts`. Passwords are not sent to or stored by the API. Adding real auth means adding token issuance to the API and replacing `auth.service.ts`; route guards and pages need no changes.
- **Scheme catalogue, eligibility rules, document readiness, assistant and image analysis.** These continue to resolve locally; `API_ROUTES` already names the paths they should use.
- **Ration card and LPG connection records.** Only requests (bookings, issues) are stored; entitlement details come from the bundled sample for the sample citizen.

The workspace store persists under `namma-seva-workspace-v1`; the auth session persists under `namma-seva:session:v1`. Both are local to the browser.

---

## 6. Product safeguards

- Eligibility results are described as preliminary; the app never claims official approval.
- Scheme pages link to the official source for verification.
- Civic Lens states that image analysis identifies visible conditions and does not establish photo authenticity.
- Documents use masked references only; no document file or Aadhaar number is requested.
- Voice input uses the browser's own speech recognition and is disabled gracefully when unsupported.

---

## 7. Tech stack

React 19, Vite, TypeScript, Tailwind CSS, shadcn-style Radix primitives, Lucide icons, React Router, Zustand, i18next / react-i18next, Recharts, Sonner toasts. API: Express 4, Mongoose 8, MongoDB Atlas.

---

## 8. Known limitations

- Authentication is local; the API trusts the citizen id it is given and has no accounts, tokens or authorisation checks.
- The scheme catalogue, eligibility rules and utility records are simplified and must be verified against official sources.
- Tamil and Tanglish coverage is partial: navigation, dashboard, onboarding, key labels and assistant replies are localised; detailed scheme copy remains English.
- Uploaded civic photos are stored as compressed data URLs. In live mode they are sent to the API (2 MB body limit); in local mode they stay in browser storage.
- Phone OTP sign-in is implemented in the auth service as an extension point but not enabled in the UI.
- Live mode requires a MongoDB Atlas database; no seed script is provided, so a fresh database starts with an empty officer queue.

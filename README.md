# Namma Seva — Citizen Services Platform

**One Platform. One Voice. Every Right.**

Namma Seva is a responsive React frontend for an Indian civic-services platform. One account covers government benefit discovery, document readiness, ration and LPG services, and civic complaint reporting — with a multilingual assistant and a connected municipal officer console.

The app uses the Express + MongoDB API in `backend/` for accounts, profiles and records. A **local** sample-data mode (bundled data, no server) remains for demos, but authentication and registration always need the API. See [section 5](#5-backend-integration).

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
VITE_API_MODE=live              # live (default) | local demo
VITE_API_BASE_URL=/api          # proxied to http://localhost:5000 in dev
```

`VITE_API_MODE` defaults to `live`, so a fresh clone talks to the API. Set it to `local` only for an offline demo.

### Running with the API

```bash
npm run backend:install         # once
cp backend/.env.example backend/.env   # then add your MongoDB Atlas URI
npm run backend:db:check        # verifies the connection string
npm run backend:db:seed         # creates the sample officer, citizen and complaints
npm run backend:dev             # API on http://localhost:5000
```

Restart `npm run dev` after starting the API. The dev server proxies `/api` to port 5000 (see `vite.config.ts`). `npm run backend:test` runs the API test suite, which needs no database.

---

## 2. Sign-in and registration

Two sample accounts are bundled for reviewing both journeys. Both are listed on the sign-in screen and can be filled with one click.

| Role | Email | Mobile | Password | Lands on |
| --- | --- | --- | --- | --- |
| Citizen | `citizen@nammaseva.in` | `9000000001` | `Citizen@123` | `/app/dashboard` |
| Municipal officer | `officer@nammaseva.in` | `9000000002` | `Officer@123` | `/officer` |

You can also create a new account on `/register`. A new citizen is routed through `/onboarding` to complete their profile before the dashboard opens; a new officer goes straight to the console. The account is saved in MongoDB (with a scrypt password hash) and the onboarding profile is linked to it, so both survive a reload and a new sign-in. New accounts start with an empty workspace — documents, complaints, services and notifications are only populated for the citizen sample account.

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
- `requestOTP(phone)` / `verifyOTP({ challengeId, code })` — phone OTP sign-in. Enabled on the sign-in screen when the API is used; local mode has no server to check a code.

In **live mode** the same service calls the API instead of the browser store:

- `POST /auth/register` and `POST /auth/login` create/check the account and return a signed token.
- `POST /auth/otp/request` and `/auth/otp/verify` issue and check the phone code.
- `POST /auth/logout` bumps a server-side token version, so every earlier token stops working.
- `GET /auth/me` restores the session; the token is sent on every API call as `Authorization: Bearer …`.
- A 401 clears the stored session and returns the app to the sign-in screen.

Passwords in the **local** account store are kept as salted SHA-256 digests (a demo, not a security boundary). In live mode the API stores scrypt hashes and the browser never receives them.

---

## 3. Feature summary

- **Dashboard** — entitlements at a glance, next actions, saved schemes and recent complaints.
- **Schemes** — searchable catalogue, eligible / check-eligibility states, saved schemes, official source links.
- **Documents** — readiness checklist with masked references; no document file is uploaded.
- **Services** — ration card and LPG connection records, cylinder booking, ration issue reporting, request history.
- **Civic Lens** — photo-led complaint filing with deterministic local analysis, timeline and resolution confirmation.
- **Assistant** — English, Tamil or Tanglish answers from the citizen's stored profile and the scheme catalogue, with voice input, loading states and a rule-based fallback.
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
| `authService.login()` / `register()` / `logout()` | `POST /api/auth/login`, `/auth/register`, `/auth/logout` |
| `authService.requestOTP()` / `verifyOTP()` | `POST /api/auth/otp/request`, `/auth/otp/verify` |
| `registerCitizen()` | `POST /api/citizens` |
| `fetchCitizen(id)` / `updateCitizenProfile(id)` | `GET` / `PATCH /api/citizens/:id` |
| `createGrievance()` | `POST /api/grievances` |
| `listGrievances()` / `getGrievance(id)` | `GET /api/grievances` / `:id` |
| `patchGrievanceStatus()` | `PATCH /api/grievances/:id/status` |
| `getOfficerStats()` | `GET /api/grievances/stats` |
| `bookCylinder()` | `POST /api/utilities/lpg/bookings` |
| `reportRationIssue()` | `POST /api/utilities/ration/issues` |
| `listServiceRequests(id)` | `GET /api/utilities/requests?citizenId=…` |
| `getAssistantReply()` | `POST /api/assistant` |
| `getRecommendationPlan()` | `GET /api/recommendations` |
| `listSchemes()` / `getScheme(id)` | `GET /api/schemes` / `GET /api/schemes/:id` |

### Local vs live mode

- `local` (default): services resolve bundled data; the workspace lives in `localStorage`.
- `live`: the adapters above call the API through `src/lib/http.ts`, which unwraps the `{ success, message, data, errors }` envelope and turns `errors` into per-field messages for the onboarding and profile forms.

In live mode the workspace store:

- creates the citizen record on onboarding (`POST /api/citizens`) and stores the returned MongoDB `id`;
- syncs complaints and service requests on sign-in, on account change and when the tab becomes visible again;
- keeps grievances and service requests out of `localStorage`, so officer updates are not masked by stale local copies;
- uses `citizen-demo` for the sample citizen, the only non-ObjectId id the API accepts;
- sends an idempotency key (`clientRequestId`) with each complaint, booking and ration report, so retries cannot create duplicates.

Every write route requires a session token. Authorisation is enforced on the server, not only in the UI:

- a citizen can only create or read their own profile, complaints and service requests;
- citizens can only confirm a resolution or reopen their own complaint;
- only an officer account can list the whole queue, read the statistics or move a complaint through the queue;
- officer sign-up needs an access code (`OFFICER_SIGNUP_CODE`) or the seed script.

### AI-assisted schemes and assistant

The external model is optional and runs only on the server:

- `backend/src/services/ai.js` sends `{ input, instructions }` to `ADAPTION_INFERENCE_URL` with native `fetch`, a timeout (`AI_TIMEOUT_MS`) and response validation. There is no Python service and no extra dependency.
- The scheme catalogue is seeded into MongoDB from `backend/src/data/schemes.js`. The API reads it, runs the same verified eligibility rules as the frontend, and sends only the shortlisted schemes to the model.
- The model may rank and explain schemes and suggest a next action. It cannot change an eligibility status, add a scheme or supply a URL: returned scheme ids are checked against the catalogue, and links are built by the server.
- Ask Namma Seva (`POST /api/assistant`) and the dashboard plan (`GET /api/recommendations`) require a session and read the citizen profile from the database. The client never sends a profile.
- Requests carry only age, gender, state, district, household ranges and document **types**. Names, phone numbers, email, passwords, document contents and Aadhaar numbers are never sent; Aadhaar-like and phone-like numbers in the question are redacted first.
- If the URL is empty, `AI_ENABLED=false`, the call times out or the answer is malformed, the server returns its rule-based answer. The frontend also falls back to its bundled engine if the API is unreachable.
- Answers render as safe Markdown: React nodes only, no `dangerouslySetInnerHTML`, no links.

Set these in `backend/.env` (see `backend/.env.example`): `ADAPTION_INFERENCE_URL`, `AI_ENABLED`, `AI_TIMEOUT_MS`, and optionally `AI_RATE_LIMIT_MAX` (default 20 requests per IP per 15 minutes).

### Not implemented by the API

- **Schemes, eligibility, documents and the assistant are server-side in live mode.** The curated catalogue lives in the `schemes` collection, the rules engine runs on the API against the stored profile, uploaded documents are saved in `backend/uploads` with metadata in MongoDB, document readiness is compared on the API, and the assistant and dashboard plan retrieve only verified scheme records. Local mode keeps the bundled demo data. Civic photo analysis stays on the device by design.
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

- **Local mode is a demo.** With `VITE_API_MODE=local` there is no server: only the two sample accounts work, they are checked in the browser, and there are no tokens or server-side role checks. Registration is disabled in this mode. Leave the default (`live`) for real accounts.
- **SMS gateway is not connected by default.** Set `SMS_PROVIDER` (`msg91` or `twilio`) with its credentials in `backend/.env` to send real codes. Until then the API creates and checks real challenges (hashed, 5-minute expiry, resend cooldown, 5 attempts) and clearly reports `smsDelivered: false`; development echoes the code in the response.
- **No password reset.** "Forgot password?" explains this on screen. An administrator must reset a password with the seed script (`SEED_RESET_PASSWORDS=true`) until a reset flow exists.
- **Scheme details are examples.** Official links were checked on 12 December 2026 (two dead Tamil Nadu links were replaced), but eligibility rules, amounts and processing times must still be confirmed on the official page. The app says so on every result.
- **Tamil and Tanglish coverage is partial.** Navigation, dashboard, onboarding, sign-in and key labels are localised; detailed scheme copy and some officer panels remain English. Tanglish is a Roman-script interface option, and the AI assistant is instructed to answer in English, Tamil or Tanglish, matching the question. The rule-based fallback answers in English and Tamil only.
- **Uploaded civic photos are stored as compressed data URLs.** The browser resizes to 900 px and lowers the JPEG quality until the data URL fits; the API accepts up to ~1.5 million characters (~1.1 MB) inside a 2 MB body. There is no object storage, so very large photo collections should move to S3 or similar.
- **A fresh Atlas database is empty until you seed it.** Run `npm run backend:db:seed` to create the sample officer, citizen, four complaints and two service requests. The scheme catalogue is loaded automatically on the first server start when the collection is empty. Officer accounts otherwise need `OFFICER_SIGNUP_CODE`.
- **Session storage is the browser.** Tokens last 12 hours by default (`AUTH_TOKEN_TTL_MINUTES`) and are revoked on logout; there is no multi-device session list.

---

## 9. Deployment

Frontend (Vercel):

1. Import the `namma_seva` folder as the project root.
2. Set `VITE_API_MODE=live` and `VITE_API_BASE_URL=https://<your-api-host>/api` in the Vercel project settings.
3. Deploy. `vercel.json` sends every route to `index.html`, so a reload on `/app/dashboard` works.

API (Render, Railway, Fly.io or a VPS):

1. Set `MONGODB_URI`, `AUTH_TOKEN_SECRET` (32+ characters), `NODE_ENV=production` and `TRUST_PROXY=1`.
2. Set `CORS_ORIGINS` to the deployed frontend origin, for example `https://namma-seva.vercel.app`.
3. Set `OTP_DEV_ECHO=false` and connect an SMS provider before real users sign in with OTP.
4. Set `ADAPTION_INFERENCE_URL`, `AI_ENABLED=true` and `AI_TIMEOUT_MS` if AI ranking is wanted. The URL is a server secret: never put it in a `VITE_*` variable. With an empty URL the app still works with rule-based recommendations.
5. Run `npm run backend:db:seed` once to load the scheme catalogue; without it the API serves the bundled copy.
6. Start with `npm start` in `backend/`.

Environment files are git-ignored. Never put database credentials in a `VITE_*` variable: those values are bundled into the browser.

---

## 10. Verification, documents, eligibility and the assistant

### Mobile OTP verification

- `POST /api/auth/phone/request` creates a hashed 6-digit challenge (5-minute expiry, 30-second resend cooldown, 5 attempts). The response reports `smsDelivered`, `deliveryChannel` and, in development only, `devCode`.
- `POST /api/auth/phone/verify` checks the code and returns a 15-minute `phoneVerificationToken` bound to that number.
- `POST /api/auth/register` accepts the token. With `REQUIRE_PHONE_VERIFICATION=true` (default when `NODE_ENV=production`) registration fails without it. The account stores `phoneVerified` / `phoneVerifiedAt`, never the code.
- Set `SMS_PROVIDER=msg91` (`MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID`, `MSG91_SENDER_ID`) or `SMS_PROVIDER=twilio` (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`) to send a real SMS.

### Profile and documents

- The profile now stores date of birth (age is calculated on the server), address, PIN code, annual income, family details and Aadhaar last four digits only. Full Aadhaar numbers and raw Aadhaar scans are not accepted or stored.
- `POST /api/documents` accepts PDF, JPG or PNG up to 5 MB (checked by magic bytes). Files are written to `backend/uploads` with metadata in the `documents` collection; `GET /api/documents/:id/file` serves a file only to its owner or an officer.
- Uploaded documents start as `pending_review`. `PATCH /api/documents/:id/status` (officer only) marks them `verified` or `rejected` with a reason. A new upload replaces the earlier file for that type; `DELETE /api/documents/:id` removes file and record.
- `GET /api/documents/readiness?schemeId=` compares uploaded documents with a scheme checklist.

### Eligibility and AI

- `GET /api/schemes`, `GET /api/schemes/:id`, `GET /api/schemes/recommendations` and `POST /api/eligibility/check` use the deterministic engine in `backend/src/services/eligibility.js` and the stored profile, never a profile sent by the browser.
- `POST /api/assistant` answers in English, Tamil or Tanglish from retrieved scheme records and rules-engine results. It stores a sanitised conversation (identity numbers and OTP codes removed).
- Set `AI_PROVIDER=openai`, `AI_API_KEY`, `AI_MODEL` (and optionally `AI_BASE_URL`) to let a model rephrase the verified answer. Without a key the built-in grounded replies are used and the response says `source: "grounded-rules"`. Set `AI_API_KEY` only in the backend environment.

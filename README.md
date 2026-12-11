# Namma Seva — AI-Powered Citizen Super-App (frontend prototype)

**One Platform. One Voice. Every Right.**

Namma Seva is a polished, responsive frontend prototype for an Indian civic-tech super-app. It connects citizens to government benefits, document readiness, everyday ration and LPG services, and civic grievance reporting — with a multilingual AI assistant and a connected municipal officer console.

> This is an **independent prototype**. It is not an official government platform and is not affiliated with, endorsed by or connected to any government body. Every scheme, complaint, document, booking and notification is **fictional demo data**. No real Aadhaar number, identity document, biometric, precise GPS location or payment data is collected.

---

## 1. Quick start

Requirements: Node.js 20+ and npm.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build
npm run preview    # serve the production build
```

Optional environment variables (`.env.local`):

```bash
VITE_API_BASE_URL=/api          # base URL for future backend adapters
VITE_USE_MOCK_API=true          # false when real endpoints exist
```

The app runs fully in **mock mode** by default. No secrets or API keys are needed or included.

---

## 2. Demo access

| Entry | How |
| --- | --- |
| Citizen | Landing page → **Get Started** to build a profile, or **Explore Demo** / “Enter citizen demo” to use the preconfigured profile. |
| Municipal officer | Landing page → “Enter as officer”, the citizen sidebar → “Open officer console”, or the profile page → demo roles. |

Preconfigured citizen: **Kavitha Raman**, 34, Madurai, Tamil Nadu, priority ration card, no LPG connection. These details produce a useful mix of eligibility states. Demo state is stored in `localStorage` under `namma-seva-demo-v1`; **Profile → Reset all demo data** restores the seed state.

Suggested end-to-end path:

1. Dashboard → ask a question or open **Benefit Finder**.
2. Check **PM Ujjwala** → review the preliminary result and document readiness.
3. Open **Civic Lens** → use a sample photo or upload one → analyse → submit.
4. Open **My Activity** → see the new complaint and its timeline.
5. Switch to the **officer console** → open the complaint → update status → return to the citizen timeline, which shows the change.

---

## 3. Feature summary

**Citizen**
- Public landing page, two-step demo entry (citizen / officer), five-step onboarding with skip and validation.
- Personalised dashboard with next best actions, AI prompt, recommendations, reminders, complaints and quick access.
- Multilingual assistant with structured response cards, suggested follow-ups, simulated voice input, image attachment preview, typing state and optional read-aloud.
- AI Entitlement Finder with search, central/state and domain filters, three assessment states, explanations, missing information, document checklist, save and preparation tracking.
- Document Hub with masked references, statuses, expiry, scheme dependencies and document-readiness comparison.
- AI Civic Lens: photo upload/preview, description (voice or text), location, simulated analysis with confidence, editable complaint, confirmation, reference and timeline.
- Everyday services: ration card, entitlement, shop and reminders; LPG connection, simulated booking, history and official provider link.
- Action centre with filters, completion/dismiss controls, saved schemes, service requests, reminders and complaint confirm/reopen.
- Notification centre and profile with household, language, accessibility, notification, privacy and role settings.

**Officer**
- Overview KPIs, live queue and category/status charts.
- Filterable, searchable complaint table with duplicate indicators.
- Complaint detail with photo evidence, mock AI summary, department routing, priority/assignee controls, status updates and audit timeline.
- Category and resolution analytics with Recharts.

All primary controls and forms work. Empty, loading, error and confirmation states are implemented.

---

## 4. Folder structure

```
src/
  components/
    ui/           shadcn-style primitives (button, card, dialog, tabs, select…)
    layout/       PublicLayout, CitizenLayout, OfficerLayout
    shared/       logo, badges, page headers, timeline, empty/error/loading, dialogs
  pages/          route screens, grouped by domain; officer pages in pages/officer/
                  (feature folders can be extracted here as the team grows)
  services/       typed async adapters (assistant, schemes, documents, grievances, utilities)
  mocks/          synthetic schemes, documents, citizens, grievances, actions, services
  store/          Zustand store with persisted demo state
  hooks/          useAsyncData
  lib/            API config, eligibility engine, i18n, mock client, utilities
  locales/        en.json, ta.json
  types/          shared domain interfaces
```

Mock data lives outside components. UI components never import mock arrays directly except through typed services and curated demo constants.

---

## 5. Architecture and integration points

Every service returns typed data asynchronously and is deliberately shaped like the future API:

| Service function | Future endpoint |
| --- | --- |
| `getAssistantReply()` | `POST /api/assistant` |
| `listSchemes()` | `GET /api/schemes` |
| `getScheme(id)` | `GET /api/schemes/:id` |
| `checkEligibility()` | `POST /api/eligibility/check` |
| `fetchDocumentReadiness()` | `GET /api/documents/readiness` |
| `analyzeCivicImage()` | `POST /api/civic/analyze` |
| `createGrievance()` | `POST /api/grievances` |
| `listGrievances()` | `GET /api/grievances` |
| `getGrievance(id)` | `GET /api/grievances/:id` |
| `patchGrievanceStatus()` | `PATCH /api/grievances/:id/status` |
| `getOfficerStats()` | `GET /api/grievances/stats` |
| action store selectors | `GET /api/actions` |

To connect a backend:

1. Set `VITE_USE_MOCK_API=false` and `VITE_API_BASE_URL`.
2. Replace the body of a service function with `fetch(API_ROUTES…)`, keeping the same input/output types.
3. Keep `src/types/index.ts` and the store contract stable so UI code needs no changes.

**AI developers:** all assistant intent handling lives in `src/services/assistant.service.ts`. `AssistantResponse` supports a natural-language reply, structured cards (`scheme`, `checklist`, `grievance`, `service`, `reminder`, `info`), suggestions and a `source` marker. Swap the intent engine for a model call and return the same shape. Never upgrade mock eligibility into an official claim.

**Backend developers:** grievances and officer updates use one shared store, so replacing the store actions with API calls keeps the citizen–officer lifecycle intact. The preliminary eligibility engine is isolated in `src/lib/eligibility.ts`.

### API configuration

See `src/lib/api-config.ts`. Endpoint constants, the base URL and the mock-mode flag are centralised there.

---

## 6. Product safeguards in the UI

- All scheme results are labelled **preliminary**; the app never claims official approval.
- Scheme rules are illustrative, and each detail page links to the official source for verification.
- Civic Lens states that image analysis identifies visible conditions and does **not** establish photo authenticity.
- Demo badges and notices identify simulated transactions, balances and bookings.
- Documents use fictional masked references only; uploads stay in the browser and are resized locally.
- The footer disclaimer states the prototype is independent of government.

---

## 7. Tech stack

React 19, Vite, TypeScript, Tailwind CSS, shadcn-style Radix primitives, Lucide icons, React Router, Zustand (persisted), i18next / react-i18next, Recharts, Sonner toasts.

---

## 8. Known limitations

- No backend, authentication, AI inference or government integration is implemented.
- Eligibility rules and the scheme catalogue are simplified synthetic samples.
- Tamil and Tanglish coverage is partial: navigation, dashboard, onboarding, key labels and assistant replies are localised; detailed scheme copy remains English.
- Voice input, read-aloud and image analysis are simulated or browser-dependent.
- Uploaded civic photos are stored as compressed data URLs in local demo state; clearing browser data removes them.

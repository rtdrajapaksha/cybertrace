# CyberTrace — Digital Footprint Analysis Platform

NIT3003 IT Capstone, Group 9. CyberTrace checks a user's email or username
against public sources, gives a risk score out of 100 with a Low / Medium /
High / Critical level, and suggests steps to reduce their exposure.

## Status

| Part | State |
| --- | --- |
| App (React Native + Expo) | Working: sign-up, login, password reset, profile, scan, results, tips, history, report, settings, admin dashboard. Runs in demo mode (sample results) until a backend address is set. |
| Backend (Node.js + Express) | Working: scan API with data breach checks (emails) and GitHub profile checks (usernames), PDF reports, audit logs, daily scan limit. 19+ automated tests. |
| Database (Supabase) | Working: 5 tables with Row-Level Security, so users only see their own data. Migration 002 (scan details) still to be run. |
| AI module | Trained: personal-information detector (DistilBERT), F1 0.931 vs 0.567 for a regex baseline. Not yet connected to the backend. |

## Privacy rules

- Email scans are limited to the logged-in account's own email address.
  Breach details are personal, so the app and the backend both enforce this.
- Username scans check public profiles only.
- Each user can see only their own scans (database Row-Level Security, plus
  per-user checks in the backend).

## Tech stack

- **App:** React Native + Expo (iOS, Android and web)
- **Backend:** Node.js + Express, deployable to Vercel
- **Database and login:** Supabase (PostgreSQL, Auth, Row-Level Security)
- **AI:** PyTorch + Hugging Face Transformers (DistilBERT)

## Project structure

```
frontend/   App: screens, components, state, services
backend/    API: routes, controllers, services, tests (backend/test)
database/   Supabase migrations (001 schema + security, 002 scan details)
ai/         PII detector: data generator, baseline, training, Colab notebook
docs/       Backend brief and project documentation
```

## Running it

**App**

```bash
cd frontend
cp .env.example .env        # fill in the Supabase URL and publishable key
npm install
npx expo start --web
```

**Backend**

```bash
cd backend
cp .env.example .env        # fill in the Supabase URL and secret key
npm install
npm run dev                 # http://localhost:4000/api/health
npm test
```

To use real scans in the app, set `EXPO_PUBLIC_API_URL=http://localhost:4000`
in `frontend/.env`. Without it the app stays in demo mode.

**AI module:** see [`ai/pii-detector/README.md`](ai/pii-detector/README.md).

Never commit a `.env` file. The Supabase secret key belongs in the backend only.

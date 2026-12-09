# CyberTrace backend brief

**For:** whoever builds the backend (Node.js + Express).
**Written:** 22 Nov 2026, from the code on `main` at that date.
**Goal:** replace the app's demo scans with real scans that are saved in Supabase, without changing the app's screens.

Read this first, then `docs/` and the code it points to. Where this brief says **(decide)**, the team hasn't chosen yet; agree it with the project owner before coding.

---

## 1. Where things stand

| Part | Status |
| --- | --- |
| Supabase project, 5 tables, Row-Level Security | Done (`database/migrations/001_initial_schema.sql`) |
| Login / sign-up (app talks to Supabase Auth directly) | Done |
| Mobile app screens (React Native + Expo) | Done, but scans are **fake** (`frontend/src/services/scanService.js`, `DEMO_MODE = true`) |
| Risk scoring rules + tip library | Done, in the **frontend** (`frontend/src/utils/riskScoring.js`, `frontend/src/utils/recommendations.js`) |
| Backend | **Not started.** `backend/src/**` contains only 2-line placeholder files. No `package.json`. |

**Why a backend is required:** the database security rules let a logged-in user only *read* scans, results and recommendations. Only a server holding the `service_role` key can write them. So nobody can fake a risk score from the app.

---

## 2. What you are building

```
App ──(user's Supabase token)──▶ Express API ──▶ OSINT sources (breaches, usernames)
                                     │
                                     └──(service_role key)──▶ Supabase Postgres
```

1. An Express server in `backend/`.
2. A login check on every request.
3. `POST /api/scans`: run a real scan, score it, save it, return it.
4. Endpoints for reading, deleting and ticking off tips.
5. Audit logging.
6. PDF report endpoint, scan limits and the Vercel entry point (done on branch `backend-setup`; deployment itself still to do).

---

## 3. Setup

### Access you need from the project owner
- GitHub: collaborator on `rtdrajapaksha/cybertrace`.
- Supabase: invited to the project (Organization settings → Team), role **Developer**. Get the keys yourself from **Project Settings → API keys**. Never ask for keys over chat.

### Create the project
```bash
cd backend
npm init -y
npm install express cors dotenv @supabase/supabase-js
npm install --save-dev nodemon
```
Add scripts to `backend/package.json`: `"dev": "nodemon src/server.js"`, `"start": "node src/server.js"`.

### `backend/.env` (never commit; already covered by the root `.gitignore`)
```
SUPABASE_URL=https://<project-id>.supabase.co   # from Supabase → Project Settings → API
SUPABASE_SERVICE_ROLE_KEY=...      # secret key: server only, never in frontend/
PORT=4000
ALLOWED_ORIGIN=http://localhost:8081
```
Also add a `backend/.env.example` with the same names and empty values.

### Branching
Work on a branch (`backend-scanner`), open a pull request into `main`. Only touch `backend/` (and a new migration in `database/migrations/` if agreed). The frontend switch-over in section 9 is a separate, small PR.

---

## 4. Use the existing folder layout

| File (exists as placeholder) | Put here |
| --- | --- |
| `src/config/env.js` | Load and check env vars; crash with a clear message if one is missing |
| `src/config/supabaseClient.js` | `createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })` |
| `src/middleware/authMiddleware.js` | Token check (section 5) |
| `src/middleware/errorHandler.js` | Turn thrown errors into `{ error: "message" }` JSON with the right status |
| `src/routes/scanRoutes.js` + `src/controllers/scanController.js` | Endpoints in section 6 |
| `src/services/scanProcessingService.js` | Run the OSINT checks, build results |
| `src/services/riskAssessmentService.js` | Scoring (copy from frontend, section 7) |
| `src/services/recommendationService.js` | Tips (copy from frontend, section 7) |
| `src/models/scanModel.js` | Supabase reads/writes for scans, results, recommendations |
| `src/utils/logger.js` | Console logging + `audit_logs` inserts |
| `src/utils/validators.js` | Identifier validation (copy `validateIdentifier` from `frontend/src/services/scanService.js`) |
| `src/routes/reportRoutes.js`, `adminRoutes.js`, `authRoutes.js` | Later. Login stays in the app (Supabase Auth); `authRoutes` probably isn't needed |

Create `src/server.js` (or `src/app.js` + `src/server.js` for Vercel, see section 11).

---

## 5. Login check (FR-12)

The app sends the logged-in user's Supabase access token:
```
Authorization: Bearer <access_token>
```
Middleware:
```js
const token = req.headers.authorization?.replace(/^Bearer /, '');
if (!token) return res.status(401).json({ error: 'Not logged in' });
const { data, error } = await supabase.auth.getUser(token);
if (error || !data.user) return res.status(401).json({ error: 'Session expired. Log in again.' });
req.user = data.user;   // use req.user.id as user_id everywhere
```
Because the backend uses the service_role key, **RLS does not protect you on the server**. Every query must filter by `req.user.id` (e.g. `.eq('user_id', req.user.id)`) or users could read each other's scans (report risk R2).

---

## 6. API

All responses are JSON. Errors: `{ "error": "Plain-English message the app can show" }`.

| Method + path | Body | Returns | Notes |
| --- | --- | --- | --- |
| `GET /api/health` | — | `{ "ok": true }` | No login needed |
| `POST /api/scans` | `{ "identifier": "you@example.com", "type": "EMAIL" }` or `type: "USERNAME"` | **201** + Scan object | Must finish in < 60 s (NFR-07). 400 on bad input |
| `GET /api/scans` | — | `[Scan, …]` newest first | Only the caller's scans |
| `GET /api/scans/:id` | — | Scan | 404 if not theirs |
| `DELETE /api/scans/:id` | — | 204 | Results + recommendations cascade |
| `PATCH /api/scans/:id/tips/:tipKey` | `{ "done": true }` | Scan | Marks a tip done / not done |
| `GET /api/scans/:id/report.pdf` | — | PDF file | Done (PDFKit, FR-19); 404 if the scan isn't the caller's |

### The Scan object (must match exactly: the screens read these fields)

This is the shape `runScan()` returns today in `frontend/src/services/scanService.js`. Keep it so no screen has to change.

```json
{
  "scan_id": "uuid",
  "identifier": "you@example.com",
  "identifier_type": "EMAIL",
  "status": "COMPLETED",
  "risk_score": 60,
  "risk_level": "HIGH",
  "created_at": "2026-11-22T10:00:00.000Z",
  "completed_at": "2026-11-22T10:00:12.000Z",
  "results": [
    {
      "result_id": "uuid",
      "category": "DATA_BREACH",
      "severity": "HIGH",
      "title": "Password exposed in a forum leak",
      "source": "XposedOrNot · ExampleForum (2019)",
      "exposed": ["Email", "Password (hashed)"],
      "tip": "change_password"
    }
  ],
  "recommendations": [
    {
      "id": "change_password",
      "key": "change_password",
      "priority": "HIGH",
      "title": "Change your leaked password",
      "rationale": "A password from a breach can be tried on your other accounts…",
      "steps": ["Change the password on the affected site", "…"],
      "icon": "key"
    }
  ],
  "completedTips": ["enable_2fa"],
  "demo": false
}
```

Rules:
- `category`: only `DATA_BREACH`, `SOCIAL_MEDIA` or `PUBLIC_RECORD`. The database also allows `OTHER`, but the app has no label for it and the results and report screens would crash (`ExposureListItem.jsx`, `ReportPreviewScreen.jsx`). Don't send `OTHER` unless you also add it to `CATEGORY_COPY` in `frontend/src/utils/riskScoring.js`.
- `severity`: `LOW`, `MEDIUM`, `HIGH`. `risk_level` also allows `CRITICAL`.
- `tip`: must be one of the 10 keys in `frontend/src/utils/recommendations.js`: `change_password`, `enable_2fa`, `watch_phishing`, `email_alias`, `private_profile`, `hide_email_commits`, `vary_usernames`, `close_inactive`, `opt_out`, `remove_public_info`. Adding a new tip means adding it there too.
- `recommendations`: built with `buildRecommendations(results)` (section 7), so it's sorted HIGH → LOW.
- `demo`: always `false` from the backend. The app hides its "Demo data" badge when false.

---

## 7. Scoring and tips: copy, don't reinvent

The rules come from the project report and are already coded:

- `frontend/src/utils/riskScoring.js`: `calculateRiskScore(results)` (HIGH +25, MEDIUM +10, LOW +5, max 100) and `riskLevelFor(score)` (≥75 CRITICAL, ≥50 HIGH, ≥25 MEDIUM, else LOW).
- `frontend/src/utils/recommendations.js`: the `TIPS` library and `buildRecommendations(results)`.

Copy both into `backend/src/services/` (convert `export` to `module.exports` if you use CommonJS). Keep them identical. If the team changes a rule, change it in both places and note it in the final report.

---

## 8. Database

### Tables (already exist)
`users`, `scans`, `scan_results`, `recommendations`, `audit_logs`. Column details: `database/README.md` and `001_initial_schema.sql`.

### Mismatch to fix first **(decide)**
The Scan object needs fields the tables don't have:

| App needs | Table today | Proposal |
| --- | --- | --- |
| `results[].title` | `scan_results.description` only | add `title text` (keep `description` for longer text) |
| `results[].exposed[]` | — | add `exposed text[] not null default '{}'` |
| `results[].tip` | — | add `tip_key text` |
| `recommendations[].key`, `priority` | only `message` | add `tip_key text`, `priority text check (priority in ('LOW','MEDIUM','HIGH'))` |
| `completedTips` | — | add `completed boolean not null default false` to `recommendations` |

Proposed `database/migrations/002_scan_details.sql` (**not run yet**; review, then run in the Supabase SQL Editor and tell the team):
```sql
alter table public.scan_results
  add column title text,
  add column exposed text[] not null default '{}',
  add column tip_key text;

alter table public.recommendations
  add column tip_key text,
  add column priority text check (priority in ('LOW', 'MEDIUM', 'HIGH')),
  add column completed boolean not null default false;
```
Never edit `001_initial_schema.sql`; it has already been run.

Store `recommendations.message` = the tip's title, `tip_key` = its key. When returning a Scan, rebuild `rationale`, `steps` and `icon` from the `TIPS` library by key.

### Saving a scan (order matters)
1. Insert `scans` row: `status: 'IN_PROGRESS'`, `user_id: req.user.id`.
2. Run checks (section 10).
3. Insert `scan_results` rows, then `recommendations` rows.
4. Update the scan: `status: 'COMPLETED'`, `risk_score`, `risk_level`, `completed_at`.
5. Insert `audit_logs`: `action: 'SCAN_COMPLETED'`, `details: { scan_id }`.

If anything throws: set `status: 'FAILED'`, log `SCAN_FAILED` with the error message, return 502 with a friendly message. Don't leave scans stuck at `IN_PROGRESS`.

### Audit actions to log (FR-20)
`SCAN_COMPLETED`, `SCAN_FAILED`, `SCAN_DELETED`, `TIP_UPDATED`, and auth failures (`AUTH_FAILED`, no `user_id`). `SIGN_UP` is already logged by a database trigger. The admin dashboard (`frontend/src/screens/AdminDashboardScreen.jsx`) shows these; add labels for new actions in its `ACTION_COPY`.

---

## 9. Switching the app over (small frontend PR, after the API works)

1. Add `EXPO_PUBLIC_API_URL=http://localhost:4000` to `frontend/.env` and `.env.example`.
2. In `frontend/src/services/scanService.js`, replace the body of `runScan()` with a `fetch` to `POST /api/scans`, sending `Authorization: Bearer ${session.access_token}` (get it with `supabase.auth.getSession()`). Keep calling `onProgress` on a timer while waiting, so the progress screen still moves. Set `DEMO_MODE = false`.
3. In `frontend/src/state/scanStore.js`, replace the AsyncStorage storage with `GET /api/scans`, and make `deleteScan` / `toggleTip` call the API.
4. Test every screen: Home, Scan, Results, Tips, History, Report, Profile.

On a phone, `localhost` means the phone itself. Use the Mac's Wi-Fi IP (e.g. `http://192.168.1.20:4000`) or the deployed Vercel URL.

---

## 10. OSINT checks **(decide sources with the team)**

Only check **public** information, only for identifiers the user owns or has permission to check (the app says so on the scan screen). Respect each site's terms and rate limits. Set a timeout of ~8 s per source, and if one source fails, carry on with the others and still return a result.

### Email → data breaches
- Proposed: **XposedOrNot** (free, no API key). **Verify the current endpoints and response format in its official docs before coding**; this brief doesn't confirm them.
- Alternative: Have I Been Pwned (paid API key).
- Suggested mapping (**decide**):

| Breach data includes | severity | tip |
| --- | --- | --- |
| Passwords (any form) | HIGH | `change_password` |
| Phone numbers or physical addresses | MEDIUM | `watch_phishing` |
| Email + name only | LOW | `email_alias` |

If a breach includes passwords, also add one `enable_2fa` result or tip (once per scan).

### Username → public profiles
- Check whether the username exists on a small list of public sites (for example GitHub via `https://api.github.com/users/<name>`, which is rate-limited to about 60 requests/hour without a token; verify).
- Suggested mapping (**decide**):

| Found | category | severity | tip |
| --- | --- | --- | --- |
| Profile shows real name / location / employer | SOCIAL_MEDIA | MEDIUM | `private_profile` |
| Public email on a developer site | SOCIAL_MEDIA | LOW | `hide_email_commits` |
| Same username on 5+ sites | SOCIAL_MEDIA | MEDIUM | `vary_usernames` |
| Account inactive for years | SOCIAL_MEDIA | LOW | `close_inactive` |

### Public records
No source has been chosen. Leave it empty for now rather than inventing data.

### AI hook (later)
The team's AI module (`ai/pii-detector/`, approved by the lecturer) will detect personal details in profile text. Keep profile bios you fetch available inside `scanProcessingService`, and leave a function such as `analyseProfileText(text)` that returns `[]` for now. It will call the AI service once that's built.

---

## 11. Later tasks

| Task | Notes |
| --- | --- |
| PDF report (FR-09, FR-19) | **Done.** `GET /api/scans/:id/report.pdf` (`src/services/reportPdfService.js`). The app's "Download PDF" button works on web for real scans |
| Scan limits (FR-22) | **Done (simple version).** `MAX_SCANS_PER_DAY` (default 10) per user per 24 h; returns 429 with a friendly message. **(decide)** whether `premium` users get more |
| Deploy to Vercel | `api/index.js` and `vercel.json` are in place. Still to do: create the Vercel project, set env vars in its dashboard, set `ALLOWED_ORIGIN` for the app's URL |
| Tests | **Done.** `npm test` runs 19 tests in `backend/test/` (Node's built-in test runner; fake Supabase and fake outside APIs, so no keys or internet needed) |

---

## 12. Testing it yourself

1. `npm run dev` → `curl http://localhost:4000/api/health` should return `{ "ok": true }`.
2. Get a token for **your own test account** with a small script using `@supabase/supabase-js` and `signInWithPassword`, then:
```bash
curl -X POST http://localhost:4000/api/scans \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"identifier":"your-test@email.com","type":"EMAIL"}'
```
3. Check the rows in Supabase → Table Editor.
4. Check another user's scan id returns 404.

---

## 13. Done when

- [x] `backend/package.json`, `.env.example`, server runs with `npm run dev`
- [x] Token check on every `/api/*` route except health; 401 otherwise
- [ ] Migration 002 agreed, run, and committed (committed; not yet run)
- [x] `POST /api/scans` returns the exact Scan shape and saves to all tables (tested with a fake database; not yet against Supabase)
- [x] Breach check working for emails, username check working for usernames
- [x] Failed sources don't crash a scan; failed scans end as `FAILED`
- [x] `GET`, `DELETE`, `PATCH tips` endpoints, all filtered by the caller
- [x] Audit log entries written
- [ ] App switched over (section 9) and every screen checked (code done: set `EXPO_PUBLIC_API_URL`; without it the app stays in demo mode)
- [ ] Pull request reviewed and merged into `main`

## Safety rules
- The `service_role` key bypasses all security: backend `.env` and Vercel only. Never in `frontend/`, never in Git, never in chat.
- Run `git status` before every commit and make sure no `.env` file is listed.
- Never run `database/seed/seed_data.sql` against real users.
- Don't store more personal data than the app shows (no raw API responses saved).

## Contact / context
- Full project history and decisions: the "CyberTrace technical handover" doc (ask the project owner for the link).
- Report milestones: scanner was due 10 Nov 2026 (overdue), risk module 30 Nov, dashboard 19 Dec, platform ready 6 Jan 2027.

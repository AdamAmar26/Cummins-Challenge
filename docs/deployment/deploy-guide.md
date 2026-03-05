# Deployment Guide — Xtern Cummins Challenge

## Architecture

```
Browser (PWA)
    │
    ├── Reads/Auth ──► Supabase (PostgreSQL + Auth + Realtime)
    │                  • RLS enforced on every table
    │                  • Magic link + email/password login
    │
    └── AI Workflow ──► FastAPI on Render (Docker)
                        • runWorkflow, submitApproval, analytics
                        • JWT validated against Supabase secret
                        • Falls back to DEMO_FALLBACK_MODE if no Ollama
```

---

## Step 1 — Create a Supabase Project

1. Go to [supabase.com](https://supabase.com) → **New Project**
2. Note down:
   - **Project URL** (`https://[ref].supabase.co`)
   - **Anon key** (Settings → API → Project API keys)
   - **Service role key** (same page — keep secret)
   - **JWT Secret** (Settings → API → JWT Secret)
   - **Database connection string** (Settings → Database → Connection string → Transaction mode)

---

## Step 2 — Run Supabase Migrations

In the Supabase dashboard, open **SQL Editor** and run:

1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_seed_demo_data.sql`

---

## Step 3 — Create Demo Auth Users

```bash
cd <repo-root>
SUPABASE_URL=https://[ref].supabase.co \
SUPABASE_SERVICE_KEY=<service_role_key> \
npx tsx supabase/scripts/create_demo_users.ts
```

Demo credentials created:

| Email | Password | Role |
|---|---|---|
| `tech1@cummins.demo` | `CumminsTech2026!` | Field Tech |
| `tech2@cummins.demo` | `CumminsTech2026!` | Field Tech |
| `supervisor@cummins.demo` | `CumminsSuper2026!` | Supervisor |

---

## Step 4 — Deploy Backend to Render

1. Go to [render.com](https://render.com) → **New Web Service**
2. Connect your GitHub repo
3. **Root directory:** `xtern-agents`
4. **Runtime:** Docker
5. **Dockerfile path:** `./Dockerfile`

**Environment variables** to set in Render dashboard:

| Variable | Value |
|---|---|
| `DATABASE_URL` | Supabase Transaction mode pooler URL |
| `SUPABASE_URL` | `https://[project-ref].supabase.co` (for ES256/JWKS verification) |
| `SUPABASE_JWT_SECRET` | Legacy JWT Secret from Supabase → JWT Keys → Legacy JWT Secret |
| `REQUIRE_AUTH` | `true` |
| `ALLOWED_ORIGINS` | Your Vercel URL (e.g. `https://xtern-cummins.vercel.app`) |
| `DEMO_FALLBACK_MODE` | `true` (free plan has no GPU; set `false` if you add Ollama) |
| `OLLAMA_BASE_URL` | Leave as `http://localhost:11434` (or your Ollama URL) |

> **Alternatively** use the `render.yaml` at the repo root for one-click deployment from the Render dashboard.

Note your Render service URL (e.g. `https://xtern-cummins-api.onrender.com`).

---

## Step 5 — Deploy Frontend to Vercel

1. Go to [vercel.com](https://vercel.com) → **Add New Project**
2. Import your GitHub repo
3. **Framework preset:** Vite
4. **Root directory:** `frontend`
5. **Build command:** `npm run build`
6. **Output directory:** `dist`
7. **Install command:** `npm install --legacy-peer-deps`

**Environment variables** to set in Vercel dashboard:

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | `https://[ref].supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon key |
| `VITE_BACKEND_URL` | Your Render service URL |

8. Click **Deploy**

---

## Step 6 — Configure Supabase Auth Redirect URLs

In Supabase → Authentication → URL Configuration:

- **Site URL:** `https://xtern-cummins.vercel.app`
- **Redirect URLs:** Add `https://xtern-cummins.vercel.app/**`

---

## Local Development

```bash
# Terminal 1 — FastAPI backend
cd xtern-agents
cp .env.example .env   # fill in DATABASE_URL and SUPABASE_JWT_SECRET
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Terminal 2 — React frontend
cd frontend
cp .env.example .env   # fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm install --legacy-peer-deps
npm run dev
```

Vite dev server proxies `/api/*` to `http://localhost:8000` automatically.

---

## PWA / Offline

The frontend is a Progressive Web App. On mobile Chrome/Safari:
- Click "Add to Home Screen" for offline capability
- Service worker caches the app shell
- Dexie.js (IndexedDB) queues tickets created offline and syncs on reconnect

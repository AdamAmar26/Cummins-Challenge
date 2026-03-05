# Environment Variables & Setup Guide — Supabase, Backend, Frontend

This guide explains **every environment variable** the project uses, **what’s required vs optional**, and **how to obtain each value** so Supabase, the backend, and the frontend work together.

---

## Quick summary: what runs without Supabase?

| Mode | Frontend | Backend | Auth |
|------|----------|---------|------|
| **Local dev (no Supabase)** | ✅ Works | ✅ Works (SQLite) | Mock login (name + role only) |
| **Local dev (with Supabase)** | ✅ Full auth | ✅ Works (Postgres or SQLite) | Real sign-in, JWT to backend |
| **Production** | Needs Vercel env | Needs Render env + Supabase | Real auth + `REQUIRE_AUTH=true` |

You only **need** Supabase if you want real user accounts (email/password, magic link) and/or PostgreSQL for the backend. For demos and local AI workflow, you can skip Supabase and use SQLite + mock login.

---

## 1. Frontend environment variables

**File:** `frontend/.env`  
**Used by:** Vite at build time; `import.meta.env.VITE_*` in code.

| Variable | Required? | How to get it | Used for |
|----------|-----------|----------------|----------|
| `VITE_SUPABASE_URL` | Only if using Supabase auth | Supabase Dashboard → **Project Settings** → **API** → **Project URL** (e.g. `https://xxxx.supabase.co`) | Supabase client; auth + Realtime |
| `VITE_SUPABASE_ANON_KEY` | Only if using Supabase auth | Same page → **Project API keys** → **anon** **public** (long JWT string) | Supabase client; safe to expose in frontend |
| `VITE_BACKEND_URL` | **No** for local dev | Leave empty locally. In production set to your backend URL (e.g. `https://xtern-cummins-api.onrender.com`) | API base URL. Empty = Vite proxies to `http://127.0.0.1:8000` |
| `VITE_API_URL` | Optional | Same as backend URL; legacy alias. Prefer `VITE_BACKEND_URL` | Fallback if `VITE_BACKEND_URL` is not set |

**How to get Supabase URL and anon key**

1. Go to [supabase.com](https://supabase.com) → sign in → create or open a project.
2. **Project Settings** (gear) → **API**.
3. Copy **Project URL** → `VITE_SUPABASE_URL`.
4. Copy **anon public** key → `VITE_SUPABASE_ANON_KEY`.

**Local dev without Supabase**

- Do **not** create `frontend/.env`, or create it with only:
  - `VITE_BACKEND_URL=` (empty)
- The app will use **mock login** (name + role). No sign-up/sign-in with email.

**Local dev with Supabase**

- Create `frontend/.env` with:
  - `VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co`
  - `VITE_SUPABASE_ANON_KEY=eyJ...`
  - `VITE_BACKEND_URL=` (empty so Vite proxies to backend)

---

## 2. Backend environment variables

**File:** `xtern-agents/.env`  
**Used by:** FastAPI (Python); `os.getenv(...)` and `python-dotenv`.

### Database

| Variable | Required? | How to get it | Used for |
|----------|-----------|----------------|----------|
| `DATABASE_URL` | **No** for local-only | Supabase Dashboard → **Project Settings** → **Database** → **Connection string** → choose **Transaction** mode → copy (replace `[YOUR-PASSWORD]` with your DB password) | PostgreSQL. If **empty**, backend uses **SQLite** (`SQLITE_PATH`) |
| `SQLITE_PATH` | Only when `DATABASE_URL` is empty | Any path; default `decision_logs.sqlite3` (relative to `xtern-agents/`) | SQLite file path |

**How to get Supabase database URL**

1. Supabase Dashboard → **Project Settings** → **Database**.
2. Under **Connection string** select **URI** and **Transaction** (pooler).
3. Copy; format:  
   `postgresql://postgres.[project-ref]:[YOUR-PASSWORD]@aws-0-[region].pooler.supabase.com:6543/postgres`
4. Replace `[YOUR-PASSWORD]` with the database password you set when creating the project (or reset it in **Database** → **Database password**).

### Auth (Supabase JWT validation)

| Variable | Required? | How to get it | Used for |
|----------|-----------|----------------|----------|
| `SUPABASE_URL` | Only if `REQUIRE_AUTH=true` or using ES256/JWKS | Same as frontend: **Project Settings** → **API** → **Project URL** | Backend fetches JWKS from `{SUPABASE_URL}/auth/v1/.well-known/jwks.json` for ES256/RS256 tokens |
| `SUPABASE_JWT_SECRET` | Only if `REQUIRE_AUTH=true` and using HS256 | **Project Settings** → **API** → **JWT Settings** → **JWT Secret** (or **JWT Keys** → **Legacy JWT Secret**) | Verify HS256 JWTs |
| `REQUIRE_AUTH` | Optional; default `false` | Set `true` on Render so protected routes require a valid JWT | When `false`, backend accepts requests without auth (mock user). When `true`, missing/invalid token → 401 |

**How to get JWT Secret**

1. Supabase Dashboard → **Project Settings** → **API**.
2. Scroll to **JWT Settings** → copy **JWT Secret** (this is the legacy HS256 secret).
3. Or **JWT Keys** → **Legacy JWT Secret** tab → copy.

### CORS

| Variable | Required? | How to get it | Used for |
|----------|-----------|----------------|----------|
| `ALLOWED_ORIGINS` | **Yes** in production | Comma-separated list of frontend origins, e.g. `https://your-app.vercel.app` | CORS. If empty, backend allows `*` (ok for local dev only). |

### Ollama (AI / LLM)

| Variable | Required? | How to get it | Used for |
|----------|-----------|----------------|----------|
| `OLLAMA_BASE_URL` | Only if using real AI (no demo mode) | Default `http://localhost:11434`. Install [Ollama](https://ollama.com), run `ollama serve` (or use default) | Backend calls Ollama for Evidence + Triage agents |
| `OLLAMA_MODEL` | Same | After install: `ollama pull mistral` (or `llama3.2`). Use that model name here | Model name for generation |

**How to get Ollama working locally**

1. Install from [ollama.com](https://ollama.com).
2. Open a terminal: `ollama pull mistral` (or `llama3.2`).
3. In `xtern-agents/.env`:  
   `OLLAMA_BASE_URL=http://localhost:11434`  
   `OLLAMA_MODEL=mistral`

### Demo / fallback mode

| Variable | Required? | How to get it | Used for |
|----------|-----------|----------------|----------|
| `DEMO_FALLBACK_MODE` | Optional; default `false` | Set `true` to skip real LLM calls and return deterministic demo output | Useful when Ollama is not installed or you want stable demo behavior |

### Agent config (optional)

| Variable | Default | Used for |
|----------|---------|----------|
| `ESCALATION_CONF_THRESHOLD` | `0.80` | Confidence threshold for escalation |
| `CONFIDENCE_FLOOR` | `0.30` | Floor for confidence scoring |
| `FAULT_CODE_DB_PATH` | `dataset/fault_codes.json` (resolved from repo) | Path to fault codes JSON (backend) |

---

## 3. One-time script: create demo users (Supabase)

**Script:** `supabase/scripts/create_demo_users.ts`  
**Run:** `SUPABASE_URL=... SUPABASE_SERVICE_KEY=... npx tsx supabase/scripts/create_demo_users.ts`

| Variable | Required? | How to get it | Used for |
|----------|-----------|----------------|----------|
| `SUPABASE_URL` | Yes for this script | Same as above: Project URL | Supabase client |
| `SUPABASE_SERVICE_KEY` | Yes for this script | **Project Settings** → **API** → **Project API keys** → **service_role** **secret** | Creates users; **never** put this in frontend or commit it. |

**How to get service_role key**

1. **Project Settings** → **API** → **Project API keys**.
2. Copy **service_role** (labeled “secret”). Use only in backend/scripts, never in browser or frontend env.

---

## 4. What’s missing in your setup (checklist)

Use this to see what you still need to add.

### If you want “local only” (no Supabase, SQLite, mock login)

- **Frontend:** Nothing required. Optional: `frontend/.env` with `VITE_BACKEND_URL=` (empty).
- **Backend:** `xtern-agents/.env` with at least:
  - `OLLAMA_BASE_URL=http://localhost:11434` (or leave and use demo mode)
  - `OLLAMA_MODEL=mistral`
  - `SQLITE_PATH=decision_logs.sqlite3` (optional; default)
  - `REQUIRE_AUTH=false`
  - No `DATABASE_URL` → SQLite is used.
- **Supabase:** Not needed.

### If you want Supabase auth (and optionally Postgres)

- **Supabase project:** Create at [supabase.com](https://supabase.com).
- **Frontend `.env`:**
  - `VITE_SUPABASE_URL` = Project URL
  - `VITE_SUPABASE_ANON_KEY` = anon public key
  - `VITE_BACKEND_URL=` (empty for local)
- **Backend `.env`:**
  - `SUPABASE_URL` = same Project URL (for JWKS if you use new JWT keys)
  - `SUPABASE_JWT_SECRET` = JWT Secret from dashboard (for HS256)
  - `REQUIRE_AUTH=false` for local (optional; set `true` in production)
  - `DATABASE_URL` = Transaction-mode Postgres URL **if** you want Postgres instead of SQLite; otherwise omit and use SQLite.
- **One-time:**
  - Run migrations `001_initial_schema.sql` and `002_seed_demo_data.sql` in Supabase SQL Editor.
  - Run `create_demo_users.ts` with `SUPABASE_URL` and `SUPABASE_SERVICE_KEY`.

### If you want production (Vercel + Render)

- **Frontend (Vercel):**
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
  - `VITE_BACKEND_URL` = your Render backend URL (e.g. `https://xtern-cummins-api.onrender.com`)
- **Backend (Render):**
  - `DATABASE_URL` = Supabase Transaction pooler URL
  - `SUPABASE_URL` and `SUPABASE_JWT_SECRET`
  - `REQUIRE_AUTH=true`
  - `ALLOWED_ORIGINS` = your Vercel URL (e.g. `https://xtern-cummins.vercel.app`)
  - `OLLAMA_BASE_URL` / `OLLAMA_MODEL` or `DEMO_FALLBACK_MODE=true` if you have no Ollama in production

---

## 5. File layout (where to put what)

```
project-root/
  .env.example                    # Root example (reference only)
  frontend/
    .env                           # VITE_SUPABASE_*, VITE_BACKEND_URL
  xtern-agents/
    .env                           # DATABASE_URL, SUPABASE_*, REQUIRE_AUTH,
                                   # ALLOWED_ORIGINS, OLLAMA_*, SQLITE_PATH, etc.
```

Never commit `.env` (they are in `.gitignore`). Copy from `.env.example` and fill in real values.

---

## 6. Supabase one-time setup (when using Supabase)

1. **Create project** at [supabase.com](https://supabase.com).
2. **Run SQL:**
   - Supabase Dashboard → **SQL Editor** → New query.
   - Run contents of `supabase/migrations/001_initial_schema.sql`.
   - Then run `supabase/migrations/002_seed_demo_data.sql`.
3. **Create demo users** (from repo root):
   ```bash
   SUPABASE_URL=https://YOUR_REF.supabase.co SUPABASE_SERVICE_KEY=your-service-role-key npx tsx supabase/scripts/create_demo_users.ts
   ```
4. **Optional:** In **Authentication** → **Users**, edit each user and set **User Metadata** to `{ "role": "tech" }` or `{ "role": "supervisor" }` (script may already do this).

---

## 7. Quick reference table

| Variable | Where | Required when | How to get it |
|----------|--------|----------------|----------------|
| `VITE_SUPABASE_URL` | frontend/.env | Using Supabase auth | Supabase → Settings → API → Project URL |
| `VITE_SUPABASE_ANON_KEY` | frontend/.env | Using Supabase auth | Supabase → Settings → API → anon public |
| `VITE_BACKEND_URL` | frontend/.env | Production (Vercel) | Your Render backend URL; empty for local |
| `DATABASE_URL` | xtern-agents/.env | Backend on Postgres | Supabase → Database → Connection string (Transaction) |
| `SUPABASE_URL` | xtern-agents/.env | REQUIRE_AUTH or JWKS | Same as Project URL |
| `SUPABASE_JWT_SECRET` | xtern-agents/.env | REQUIRE_AUTH or HS256 | Supabase → API → JWT Secret |
| `REQUIRE_AUTH` | xtern-agents/.env | Production: set true | `false` local, `true` Render |
| `ALLOWED_ORIGINS` | xtern-agents/.env | Production CORS | Vercel app URL, comma-separated |
| `SUPABASE_SERVICE_KEY` | env when running script | One-time create_demo_users | Supabase → API → service_role secret |
| `OLLAMA_BASE_URL` | xtern-agents/.env | Real AI (no demo mode) | `http://localhost:11434` or your Ollama URL |
| `OLLAMA_MODEL` | xtern-agents/.env | Real AI | e.g. `mistral` after `ollama pull mistral` |
| `SQLITE_PATH` | xtern-agents/.env | When DATABASE_URL empty | Default `decision_logs.sqlite3` |

This is everything needed for Supabase, backend, and frontend to work together; use the sections above to obtain each value and fix what’s missing.

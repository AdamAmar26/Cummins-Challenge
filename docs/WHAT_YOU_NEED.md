# What You Need to Provide — Complete Checklist

This document lists everything you need to configure and provide to run the full stack (frontend + backend + Supabase) in development and production.

---

## 1. Supabase Project

Create a project at [supabase.com](https://supabase.com) if you haven’t already.

### From Supabase Dashboard

| What | Where to Find | Used For |
|------|---------------|----------|
| **Project URL** | Project Settings → API → Project URL | `SUPABASE_URL` (backend), `VITE_SUPABASE_URL` (frontend) |
| **Anon (publishable) key** | Project Settings → API → Project API keys → `anon` `public` | `VITE_SUPABASE_ANON_KEY` (frontend only) |
| **Service role key** | Project Settings → API → Project API keys → `service_role` `secret` | One-time: `create_demo_users.ts` script. **Never** expose in frontend. |
| **JWT Secret (Legacy)** | Project Settings → JWT Keys → Legacy JWT Secret tab → Copy | `SUPABASE_JWT_SECRET` (backend JWT verification for HS256 tokens) |
| **Database URL** | Project Settings → Database → Connection string → **Transaction** mode | `DATABASE_URL` (backend PostgreSQL) |

### JWT Keys Note

Supabase supports:

- **Legacy HS256**: Uses the JWT Secret. Set `SUPABASE_JWT_SECRET` for this.
- **New ECC (ES256)**: Uses JWKS at `{SUPABASE_URL}/auth/v1/.well-known/jwks.json`. Set `SUPABASE_URL` so the backend can verify these tokens.

The backend supports both. If you use the new signing keys, set `SUPABASE_URL`; the legacy secret is optional for older tokens.

---

## 2. Frontend Environment Variables

Create `frontend/.env` (or set in Vercel):

```env
VITE_SUPABASE_URL=https://[your-project-ref].supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
VITE_BACKEND_URL=                    # Leave empty for local dev (uses proxy)
```

For production (Vercel), also set:

```env
VITE_BACKEND_URL=https://xtern-cummins-api.onrender.com
```

---

## 3. Backend Environment Variables

Create `xtern-agents/.env` (or set in Render):

```env
# Database
DATABASE_URL=postgresql://postgres.[ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres

# Auth (JWT validation)
SUPABASE_URL=https://[project-ref].supabase.co
SUPABASE_JWT_SECRET=your-legacy-jwt-secret

# Auth enforcement: "true" on Render, "false" for local dev
REQUIRE_AUTH=false

# CORS (production only)
ALLOWED_ORIGINS=https://your-app.vercel.app

# Optional
DEMO_FALLBACK_MODE=false
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.2
```

---

## 4. One-Time Setup Steps

### A. Run Supabase Migrations

In Supabase → SQL Editor, run in order:

1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_seed_demo_data.sql`

### B. Create Demo Auth Users

```bash
SUPABASE_URL=https://[ref].supabase.co \
SUPABASE_SERVICE_KEY=your-service-role-key \
npx tsx supabase/scripts/create_demo_users.ts
```

This creates:

- `tech1@cummins.demo` / `CumminsTech2026!`
- `tech2@cummins.demo` / `CumminsTech2026!`
- `supervisor@cummins.demo` / `CumminsSuper2026!`

### C. Set User Roles in Supabase

For each user, set `user_metadata.role`:

- Tech users: `{ "role": "tech" }`
- Supervisor: `{ "role": "supervisor" }`

You can do this in Supabase Auth → Users → Edit user → User Metadata, or via the `create_demo_users.ts` script (it sets this automatically).

---

## 5. Quick Reference

| Variable | Frontend | Backend | Required When |
|----------|----------|---------|---------------|
| `VITE_SUPABASE_URL` | ✓ | — | Supabase auth + Realtime |
| `VITE_SUPABASE_ANON_KEY` | ✓ | — | Supabase auth + Realtime |
| `VITE_BACKEND_URL` | ✓ | — | Production (Vercel) |
| `DATABASE_URL` | — | ✓ | Backend using Postgres |
| `SUPABASE_URL` | — | ✓ | ES256/JWKS JWT verification |
| `SUPABASE_JWT_SECRET` | — | ✓ | HS256 JWT verification or when `REQUIRE_AUTH=true` |
| `REQUIRE_AUTH` | — | ✓ | `true` on Render |
| `ALLOWED_ORIGINS` | — | ✓ | Production CORS |
| `SUPABASE_SERVICE_KEY` | — | Script only | One-time `create_demo_users.ts` |

---

## 6. What You Need From Me (Summary)

1. **Supabase Project URL** — e.g. `https://xxx.supabase.co`
2. **Supabase Anon Key** — for frontend
3. **Supabase Service Role Key** — only for running `create_demo_users.ts` once
4. **Legacy JWT Secret** — from JWT Keys → Legacy JWT Secret (for backend)
5. **Database Connection String** — Transaction mode pooler URL
6. **Production URLs** — Vercel app URL (for `ALLOWED_ORIGINS`), Render backend URL (for `VITE_BACKEND_URL`)

After you provide these, set them in `.env` files or in your hosting dashboards (Vercel, Render).

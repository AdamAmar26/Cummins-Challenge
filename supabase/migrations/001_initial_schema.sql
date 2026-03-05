-- =============================================================================
-- CumminsTech AI — Supabase PostgreSQL Initial Schema
-- Supabase Project: flerstih8lpurkedpk.supabase.co
-- Run via: Supabase Dashboard → SQL Editor → New Query
-- =============================================================================

-- ─── Extensions ──────────────────────────────────────────────────────────────

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── profiles ─────────────────────────────────────────────────────────────────
-- Extends auth.users (Supabase managed).
-- One row per authenticated user, created automatically via trigger.

CREATE TABLE IF NOT EXISTS public.profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name   TEXT NOT NULL,
  role        TEXT NOT NULL CHECK (role IN ('tech', 'supervisor', 'admin')),
  employee_id TEXT,
  site        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Auto-create profile row on new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role, employee_id, site)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', NEW.email),
    COALESCE(NEW.raw_user_meta_data->>'role', 'tech'),
    NEW.raw_user_meta_data->>'employee_id',
    NEW.raw_user_meta_data->>'site'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ─── service_tickets ─────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.service_tickets (
  id                  SERIAL PRIMARY KEY,
  ticket_id           TEXT UNIQUE NOT NULL,
  workflow_id         TEXT NOT NULL DEFAULT '',
  status              TEXT NOT NULL DEFAULT 'DRAFT',
  priority            TEXT NOT NULL DEFAULT 'medium',
  issue_text          TEXT NOT NULL,
  location_context    TEXT,
  created_by          UUID NOT NULL REFERENCES auth.users(id),
  assigned_tech       TEXT,
  assigned_supervisor TEXT,
  evidence_json       TEXT NOT NULL DEFAULT '{}',
  offline_created     BOOLEAN NOT NULL DEFAULT false,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ,
  synced_at           TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_service_tickets_created_by ON public.service_tickets(created_by);
CREATE INDEX IF NOT EXISTS idx_service_tickets_status ON public.service_tickets(status);
CREATE INDEX IF NOT EXISTS idx_service_tickets_created_at ON public.service_tickets(created_at DESC);

-- ─── decision_logs ───────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.decision_logs (
  id                  SERIAL PRIMARY KEY,
  ticket_id           TEXT NOT NULL,
  workflow_id         TEXT NOT NULL,
  agent_name          TEXT NOT NULL,
  agent_version       TEXT,
  status              TEXT NOT NULL DEFAULT 'logged',
  input_json          TEXT NOT NULL DEFAULT '{}',
  output_json         TEXT NOT NULL DEFAULT '{}',
  confidence_score    FLOAT,
  escalation_required BOOLEAN NOT NULL DEFAULT false,
  risk_level          TEXT,
  created_by          UUID REFERENCES auth.users(id),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_decision_logs_ticket_id ON public.decision_logs(ticket_id);
CREATE INDEX IF NOT EXISTS idx_decision_logs_status ON public.decision_logs(status);
CREATE INDEX IF NOT EXISTS idx_decision_logs_created_by ON public.decision_logs(created_by);

-- ─── approval_records ────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.approval_records (
  id              SERIAL PRIMARY KEY,
  decision_log_id INTEGER NOT NULL REFERENCES public.decision_logs(id),
  ticket_id       TEXT NOT NULL,
  supervisor_id   TEXT NOT NULL,
  supervisor_name TEXT NOT NULL,
  action          TEXT NOT NULL CHECK (action IN ('approved', 'denied', 'info_requested')),
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_approval_records_ticket_id ON public.approval_records(ticket_id);
CREATE INDEX IF NOT EXISTS idx_approval_records_log_id ON public.approval_records(decision_log_id);

-- ─── workflow_events ─────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.workflow_events (
  event_id     SERIAL PRIMARY KEY,
  workflow_id  TEXT NOT NULL,
  ticket_id    TEXT NOT NULL,
  event_type   TEXT NOT NULL,
  agent_name   TEXT,
  stage        TEXT NOT NULL,
  confidence   FLOAT,
  risk_level   TEXT,
  reason_codes TEXT[] DEFAULT '{}',
  payload      JSONB,
  duration_ms  INTEGER,
  timestamp    TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at     TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_workflow_events_workflow_id ON public.workflow_events(workflow_id);
CREATE INDEX IF NOT EXISTS idx_workflow_events_ticket_id ON public.workflow_events(ticket_id);

-- =============================================================================
-- Row Level Security (RLS)
-- =============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.decision_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workflow_events ENABLE ROW LEVEL SECURITY;

-- ─── profiles RLS ────────────────────────────────────────────────────────────

CREATE POLICY "profiles_read_own_or_supervisor"
  ON public.profiles FOR SELECT
  USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.profiles p2
      WHERE p2.id = auth.uid() AND p2.role IN ('supervisor', 'admin')
    )
  );

CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT
  WITH CHECK (id = auth.uid());

CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid());

-- ─── service_tickets RLS ─────────────────────────────────────────────────────

-- Technicians see only their own tickets; supervisors/admins see all
CREATE POLICY "tickets_read"
  ON public.service_tickets FOR SELECT
  USING (
    created_by = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('supervisor', 'admin')
    )
  );

-- Technicians can only create tickets for themselves
CREATE POLICY "tickets_insert"
  ON public.service_tickets FOR INSERT
  WITH CHECK (created_by = auth.uid());

-- Technicians update own; supervisors update any
CREATE POLICY "tickets_update"
  ON public.service_tickets FOR UPDATE
  USING (
    created_by = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('supervisor', 'admin')
    )
  );

-- Only service_role key (backend agent) can delete — no user policy needed
-- (RLS blocking without policy means no user delete unless explicitly granted)

-- ─── decision_logs RLS ───────────────────────────────────────────────────────

-- Technicians see logs for their own tickets; supervisors see all
CREATE POLICY "logs_read"
  ON public.decision_logs FOR SELECT
  USING (
    ticket_id IN (
      SELECT ticket_id FROM public.service_tickets WHERE created_by = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('supervisor', 'admin')
    )
  );

-- Only backend (service_role key) writes decision logs — no user insert policy
-- This is intentional: field techs and supervisors read only; AI agents write

-- ─── approval_records RLS ────────────────────────────────────────────────────

-- Supervisors can insert approvals
CREATE POLICY "approvals_insert_supervisor"
  ON public.approval_records FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('supervisor', 'admin')
    )
  );

-- Visible to ticket owner AND supervisors
CREATE POLICY "approvals_read"
  ON public.approval_records FOR SELECT
  USING (
    ticket_id IN (
      SELECT ticket_id FROM public.service_tickets WHERE created_by = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('supervisor', 'admin')
    )
  );

-- ─── workflow_events RLS ─────────────────────────────────────────────────────

-- Visible to ticket owner AND supervisors
CREATE POLICY "workflow_events_read"
  ON public.workflow_events FOR SELECT
  USING (
    ticket_id IN (
      SELECT ticket_id FROM public.service_tickets WHERE created_by = auth.uid()
    )
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('supervisor', 'admin')
    )
  );

-- =============================================================================
-- Realtime subscriptions (enable for relevant tables)
-- Run in Supabase Dashboard → Database → Replication
-- Or via API: these statements enable replication for the tables
-- =============================================================================

-- Enable Realtime for service_tickets and decision_logs
-- (do this in Supabase Dashboard → Database → Replication → Supabase Realtime)
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.service_tickets;
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.decision_logs;
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.approval_records;

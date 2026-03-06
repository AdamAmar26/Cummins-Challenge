-- ================================================================
-- FULL SUPABASE SETUP — â€” Run this ONCE in Supabase SQL Editor
-- Supabase Project: iferxttshbljsxrkedpk
-- ================================================================

-- =============================================================================
-- CumminsTech AI — â€” Supabase PostgreSQL Initial Schema
-- Supabase Project: flerstih8lpurkedpk.supabase.co
-- Run via: Supabase Dashboard → â†’ SQL Editor â†’ New Query
-- =============================================================================

-- â”€â”€â”€ Extensions â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- â”€â”€â”€ profiles â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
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

-- â”€â”€â”€ service_tickets â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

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

-- â”€â”€â”€ decision_logs â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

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

-- â”€â”€â”€ approval_records â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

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

-- â”€â”€â”€ workflow_events â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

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

-- â”€â”€â”€ profiles RLS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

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

-- â”€â”€â”€ service_tickets RLS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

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

-- Only service_role key (backend agent) can delete â€” no user policy needed
-- (RLS blocking without policy means no user delete unless explicitly granted)

-- â”€â”€â”€ decision_logs RLS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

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

-- Only backend (service_role key) writes decision logs â€” no user insert policy
-- This is intentional: field techs and supervisors read only; AI agents write

-- â”€â”€â”€ approval_records RLS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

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

-- â”€â”€â”€ workflow_events RLS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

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
-- Run in Supabase Dashboard â†’ Database â†’ Replication
-- Or via API: these statements enable replication for the tables
-- =============================================================================

-- Enable Realtime for service_tickets and decision_logs
-- (do this in Supabase Dashboard â†’ Database â†’ Replication â†’ Supabase Realtime)
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.service_tickets;
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.decision_logs;
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.approval_records;


-- ================================================================
-- SEED DATA (002) â€” Demo tickets, logs, approvals, events
-- ================================================================

-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
-- 002 Â· Demo seed data
--
-- Creates demo profiles (non-auth users for display purposes), sample service
-- tickets across all status states, decision logs, approval records, and
-- workflow events to populate the dashboards out of the box.
--
-- Auth users (email + password) must be created via Supabase Auth Console or
-- the invite script (scripts/create_demo_users.ts).  The UUIDs below are
-- placeholders â€” replace with real auth.users.id values after creation.
-- â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

BEGIN;

-- â”€â”€ Demo user UUIDs (replace after creating in Supabase Auth) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
DO $$
BEGIN
  -- Tech 1: Jordan Rivera  (field technician)
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = '98c93085-9e1a-4a6e-be04-6451b002367b') THEN
    INSERT INTO public.profiles (id, full_name, role, employee_id, site)
    VALUES ('98c93085-9e1a-4a6e-be04-6451b002367b', 'Jordan Rivera', 'tech', 'EMP-1001', 'Columbus Plant');
  END IF;

  -- Tech 2: Sam Chen  (field technician)
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = 'e083ed4c-1003-4a41-8689-34d58cec793d') THEN
    INSERT INTO public.profiles (id, full_name, role, employee_id, site)
    VALUES ('e083ed4c-1003-4a41-8689-34d58cec793d', 'Sam Chen', 'tech', 'EMP-1002', 'Seymour Plant');
  END IF;

  -- Supervisor: Morgan Clarke
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = '2576ab02-56bd-4c30-8c15-8395eb5a175e') THEN
    INSERT INTO public.profiles (id, full_name, role, employee_id, site)
    VALUES ('2576ab02-56bd-4c30-8c15-8395eb5a175e', 'Morgan Clarke', 'supervisor', 'MGR-2001', 'Columbus Plant');
  END IF;
END $$;


-- â”€â”€ Service Tickets â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

INSERT INTO public.service_tickets (
  ticket_id, workflow_id, status, priority,
  issue_text, location_context,
  assigned_tech, assigned_supervisor,
  evidence_json, offline_created, created_by
) VALUES

-- Resolved ticket
(
  'TKT-DEMO-001', 'WF-DEMO-001', 'RESOLVED', 'high',
  'Engine oil pressure warning light on X15 engine. Pressure reading 28 PSI at idle, drops to 22 PSI under load. Last oil change 1,200 hrs ago.',
  'Columbus Plant â€“ Bay 3, Unit #C-042',
  'Jordan Rivera', 'Morgan Clarke',
  '{"fault_codes":["SPN 100 FMI 1","SPN 100 FMI 18"],"oil_pressure_psi":28,"engine_temp_f":215,"hours_since_service":1200}',
  false,
  '98c93085-9e1a-4a6e-be04-6451b002367b'
),

-- Pending approval
(
  'TKT-DEMO-002', 'WF-DEMO-002', 'PENDING_APPROVAL', 'high',
  'Coolant leak detected at cylinder head gasket area on ISX15 engine. Coolant loss ~0.5L per 8-hr shift. White smoke from exhaust on cold start.',
  'Seymour Plant â€“ Bay 7, Unit #S-019',
  'Sam Chen', 'Morgan Clarke',
  '{"fault_codes":["SPN 110 FMI 0","SPN 111 FMI 1"],"coolant_temp_f":240,"coolant_level":"low","white_smoke":true}',
  false,
  'e083ed4c-1003-4a41-8689-34d58cec793d'
),

-- In progress
(
  'TKT-DEMO-003', 'WF-DEMO-003', 'IN_PROGRESS', 'medium',
  'Turbocharger boost pressure below spec on QSK50. Boost reads 18 PSI vs expected 26 PSI at rated RPM. No audible whistle or visible oil leak at turbo.',
  'Columbus Plant â€“ Bay 1, Unit #C-007',
  'Jordan Rivera', NULL,
  '{"fault_codes":["SPN 102 FMI 18"],"boost_psi":18,"expected_boost_psi":26,"exhaust_smoke":"none"}',
  false,
  '98c93085-9e1a-4a6e-be04-6451b002367b'
),

-- Triaging
(
  'TKT-DEMO-004', 'WF-DEMO-004', 'TRIAGING', 'medium',
  'Intermittent DEF system fault on B6.7 engine. SCR efficiency below 70%, urea dosing unstable. Code clears after restart but returns within 30 min.',
  'Seymour Plant â€“ Bay 2, Unit #S-033',
  'Sam Chen', NULL,
  '{"fault_codes":["SPN 4364 FMI 18","SPN 3361 FMI 2"],"scr_efficiency_pct":68,"def_level_pct":45}',
  false,
  'e083ed4c-1003-4a41-8689-34d58cec793d'
),

-- Collecting evidence
(
  'TKT-DEMO-005', 'WF-DEMO-005', 'COLLECTING_EVIDENCE', 'low',
  'Unusual vibration felt at 1400â€“1600 RPM range on ISB 6.7. Vibration isolated to front of engine, possibly belt or harmonic balancer.',
  'Columbus Plant â€“ Bay 5, Unit #C-088',
  'Jordan Rivera', NULL,
  '{"fault_codes":[],"vibration_rpm_range":"1400-1600","location":"front of engine"}',
  false,
  '98c93085-9e1a-4a6e-be04-6451b002367b'
),

-- Draft (offline created)
(
  'TKT-DEMO-006', 'WF-DEMO-006', 'DRAFT', 'low',
  'Fuel filter clogged indicator light on. Fuel consumption increased ~15% over past week.',
  'Remote Site Alpha â€“ Generator Set #R-004',
  'Jordan Rivera', NULL,
  '{"fault_codes":["SPN 95 FMI 1"],"fuel_consumption_increase_pct":15}',
  true,
  '98c93085-9e1a-4a6e-be04-6451b002367b'
),

-- Second resolved
(
  'TKT-DEMO-007', 'WF-DEMO-007', 'RESOLVED', 'high',
  'Complete engine shutdown on X15 Efficiency Series. Fault log shows multiple SPN 191 FMI 14 (transmission shaft speed) events preceding shutdown.',
  'Columbus Plant â€“ Bay 3, Unit #C-055',
  'Sam Chen', 'Morgan Clarke',
  '{"fault_codes":["SPN 191 FMI 14","SPN 970 FMI 9"],"last_shutdown_rpm":0,"engine_hours":8450}',
  false,
  'e083ed4c-1003-4a41-8689-34d58cec793d'
),

-- Second pending approval
(
  'TKT-DEMO-008', 'WF-DEMO-008', 'PENDING_APPROVAL', 'high',
  'EGR valve stuck open causing excessive smoke and loss of power. Black smoke under load, EGR differential pressure sensor reading anomalous values.',
  'Seymour Plant â€“ Bay 9, Unit #S-047',
  'Sam Chen', 'Morgan Clarke',
  '{"fault_codes":["SPN 27 FMI 9","SPN 2791 FMI 3"],"egr_differential_kpa":12,"smoke_color":"black"}',
  false,
  'e083ed4c-1003-4a41-8689-34d58cec793d'
)

ON CONFLICT (ticket_id) DO NOTHING;


-- â”€â”€ Decision Logs â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

INSERT INTO public.decision_logs (
  workflow_id, ticket_id, agent_name, agent_version,
  input_json, output_json,
  confidence_score, escalation_required, status
) VALUES

-- TKT-DEMO-001 resolved triage
(
  'WF-DEMO-001', 'TKT-DEMO-001', 'TriageAgent', '1.0.0',
  '{"issue_text":"Engine oil pressure warning","fault_codes":["SPN 100 FMI 1"]}',
  '{"triage":{"suspected_root_causes":["Worn main bearing shells","Faulty oil pressure sensor","Blocked oil pickup strainer"],"risk_level":"high","recommended_next_steps":["Perform oil sample analysis","Inspect oil pressure sending unit","Check oil level and viscosity"],"confidence":0.91,"safety_notes":["Do not operate engine above idle until oil pressure is confirmed adequate","Risk of catastrophic bearing failure if operated under load"]},"escalation":{"escalation_required":false,"reason_codes":[],"required_role":"tech","approval_required_for_actions":[]}}',
  0.91, false, 'logged'
),

-- TKT-DEMO-002 pending escalation
(
  'WF-DEMO-002', 'TKT-DEMO-002', 'TriageAgent', '1.0.0',
  '{"issue_text":"Coolant leak at cylinder head gasket","fault_codes":["SPN 110 FMI 0","SPN 111 FMI 1"]}',
  '{"triage":{"suspected_root_causes":["Failed head gasket","Cracked cylinder head","Loose head bolts"],"risk_level":"high","recommended_next_steps":["Perform combustion leak test on cooling system","Pressure test cooling system","Inspect cylinder head surface flatness"],"confidence":0.73,"safety_notes":["Engine must remain shut down â€” coolant in combustion chamber risk","Wear PPE when inspecting hot coolant system"]},"escalation":{"escalation_required":true,"reason_codes":["LOW_CONFIDENCE","HIGH_RISK_REPAIR","COMPONENT_COST_THRESHOLD"],"required_role":"supervisor","approval_required_for_actions":["cylinder_head_removal","major_gasket_replacement"]}}',
  0.73, true, 'pending_approval'
),

-- TKT-DEMO-007 resolved triage
(
  'WF-DEMO-007', 'TKT-DEMO-007', 'TriageAgent', '1.0.0',
  '{"issue_text":"Complete engine shutdown","fault_codes":["SPN 191 FMI 14","SPN 970 FMI 9"]}',
  '{"triage":{"suspected_root_causes":["Transmission output shaft speed sensor failure","CAN bus communication fault","ECM software fault"],"risk_level":"high","recommended_next_steps":["Check transmission speed sensor wiring harness","Verify CAN bus termination resistors","Update ECM to latest calibration"],"confidence":0.88,"safety_notes":["Do not operate until driveline integrity is confirmed","Transmission engagement prohibited until fault resolved"]},"escalation":{"escalation_required":false,"reason_codes":[],"required_role":"tech","approval_required_for_actions":[]}}',
  0.88, false, 'logged'
),

-- TKT-DEMO-008 pending escalation
(
  'WF-DEMO-008', 'TKT-DEMO-008', 'TriageAgent', '1.0.0',
  '{"issue_text":"EGR valve stuck open","fault_codes":["SPN 27 FMI 9","SPN 2791 FMI 3"]}',
  '{"triage":{"suspected_root_causes":["Failed EGR valve actuator","Clogged EGR cooler passages","Faulty EGR differential pressure sensor"],"risk_level":"high","recommended_next_steps":["Inspect EGR valve for carbon buildup","Test EGR actuator with diagnostic tool","Check EGR cooler for restriction"],"confidence":0.69,"safety_notes":["Prolonged operation with open EGR can cause catalyst damage","Ensure emissions compliance before returning to service"]},"escalation":{"escalation_required":true,"reason_codes":["LOW_CONFIDENCE","EMISSIONS_COMPLIANCE_RISK"],"required_role":"supervisor","approval_required_for_actions":["egr_valve_replacement","egr_cooler_cleaning"]}}',
  0.69, true, 'pending_approval'
)

ON CONFLICT DO NOTHING;


-- â”€â”€ Approval Records â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

INSERT INTO public.approval_records (
  decision_log_id, ticket_id,
  supervisor_id, supervisor_name,
  action, notes
)
SELECT
  dl.id,
  'TKT-DEMO-001',
  '2576ab02-56bd-4c30-8c15-8395eb5a175e',
  'Morgan Clarke',
  'approved',
  'Oil pressure issue confirmed as sensor fault after lab analysis. Cleared for return to service after sensor swap.'
FROM public.decision_logs dl
WHERE dl.ticket_id = 'TKT-DEMO-001' AND dl.agent_name = 'TriageAgent'
ON CONFLICT DO NOTHING;

INSERT INTO public.approval_records (
  decision_log_id, ticket_id,
  supervisor_id, supervisor_name,
  action, notes
)
SELECT
  dl.id,
  'TKT-DEMO-007',
  '2576ab02-56bd-4c30-8c15-8395eb5a175e',
  'Morgan Clarke',
  'approved',
  'CAN bus fault confirmed. ECM reprogrammed. Unit cleared for operations.'
FROM public.decision_logs dl
WHERE dl.ticket_id = 'TKT-DEMO-007' AND dl.agent_name = 'TriageAgent'
ON CONFLICT DO NOTHING;


-- â”€â”€ Workflow Events â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

INSERT INTO public.workflow_events (
  workflow_id, ticket_id, event_type, agent_name, stage,
  confidence, risk_level, reason_codes, payload
) VALUES

('WF-DEMO-001', 'TKT-DEMO-001', 'AGENT_COMPLETED', 'KnowledgeAgent', 'knowledge_retrieval',
 NULL, NULL, '{}', '{"matched_codes":2,"highest_implied_risk":"high"}'),

('WF-DEMO-001', 'TKT-DEMO-001', 'AGENT_COMPLETED', 'EvidenceAgent', 'evidence_collection',
 NULL, NULL, '{}', '{"missing_evidence":[],"steps_count":3}'),

('WF-DEMO-001', 'TKT-DEMO-001', 'AGENT_COMPLETED', 'TriageAgent', 'triage',
 0.91, 'high', '{}', '{"confidence":0.91}'),

('WF-DEMO-001', 'TKT-DEMO-001', 'WORKFLOW_COMPLETED', NULL, 'completed',
 0.91, 'high', '{}', '{"status":"RESOLVED"}'),

('WF-DEMO-002', 'TKT-DEMO-002', 'AGENT_COMPLETED', 'TriageAgent', 'triage',
 0.73, 'high', '{}', '{"confidence":0.73}'),

('WF-DEMO-002', 'TKT-DEMO-002', 'ESCALATION_REQUIRED', 'EscalationAgent', 'escalation',
 0.73, 'high', '{"LOW_CONFIDENCE","HIGH_RISK_REPAIR","COMPONENT_COST_THRESHOLD"}',
 '{"required_role":"supervisor"}'),

('WF-DEMO-008', 'TKT-DEMO-008', 'ESCALATION_REQUIRED', 'EscalationAgent', 'escalation',
 0.69, 'high', '{"LOW_CONFIDENCE","EMISSIONS_COMPLIANCE_RISK"}',
 '{"required_role":"supervisor"}')

ON CONFLICT DO NOTHING;

COMMIT;



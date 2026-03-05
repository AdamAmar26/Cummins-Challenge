-- ================================================================
-- FIX: Supabase RLS Infinite Recursion on profiles table
-- ================================================================
-- PROBLEM: All policies that query `profiles` to check role cause
--   infinite recursion because the query itself re-triggers the
--   `profiles_read_own_or_supervisor` RLS policy.
-- ERROR: "infinite recursion detected in policy for relation profiles"
--
-- FIX: Create a SECURITY DEFINER helper function that bypasses RLS
--   when reading the current user's role. All policies use this
--   function instead of querying profiles directly.
--
-- HOW TO RUN:
--   1. Supabase Dashboard → SQL Editor → New Query
--   2. Paste this entire file → Run
-- ================================================================

BEGIN;

-- Step 1: Create a helper function that reads the current user's role
-- SECURITY DEFINER means it runs with the function owner's permissions
-- (bypasses RLS), preventing infinite recursion.
CREATE OR REPLACE FUNCTION public.get_my_role()
  RETURNS TEXT
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid()
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_role() TO anon;

-- ── profiles RLS ─────────────────────────────────────────────────────────────
-- Drop the recursive policy and replace with helper-based version

DROP POLICY IF EXISTS "profiles_read_own_or_supervisor" ON public.profiles;

CREATE POLICY "profiles_read_own_or_supervisor"
  ON public.profiles FOR SELECT
  USING (
    id = auth.uid()
    OR public.get_my_role() IN ('supervisor', 'admin')
  );

-- ── service_tickets RLS ──────────────────────────────────────────────────────

DROP POLICY IF EXISTS "tickets_read" ON public.service_tickets;

CREATE POLICY "tickets_read"
  ON public.service_tickets FOR SELECT
  USING (
    created_by = auth.uid()
    OR public.get_my_role() IN ('supervisor', 'admin')
  );

DROP POLICY IF EXISTS "tickets_update" ON public.service_tickets;

CREATE POLICY "tickets_update"
  ON public.service_tickets FOR UPDATE
  USING (
    created_by = auth.uid()
    OR public.get_my_role() IN ('supervisor', 'admin')
  );

-- ── decision_logs RLS ────────────────────────────────────────────────────────

DROP POLICY IF EXISTS "logs_read" ON public.decision_logs;

CREATE POLICY "logs_read"
  ON public.decision_logs FOR SELECT
  USING (
    ticket_id IN (
      SELECT ticket_id FROM public.service_tickets WHERE created_by = auth.uid()
    )
    OR public.get_my_role() IN ('supervisor', 'admin')
  );

-- ── approval_records RLS ─────────────────────────────────────────────────────

DROP POLICY IF EXISTS "approvals_insert_supervisor" ON public.approval_records;

CREATE POLICY "approvals_insert_supervisor"
  ON public.approval_records FOR INSERT
  WITH CHECK (
    public.get_my_role() IN ('supervisor', 'admin')
  );

DROP POLICY IF EXISTS "approvals_read" ON public.approval_records;

CREATE POLICY "approvals_read"
  ON public.approval_records FOR SELECT
  USING (
    ticket_id IN (
      SELECT ticket_id FROM public.service_tickets WHERE created_by = auth.uid()
    )
    OR public.get_my_role() IN ('supervisor', 'admin')
  );

-- ── workflow_events RLS ──────────────────────────────────────────────────────

DROP POLICY IF EXISTS "workflow_events_read" ON public.workflow_events;

CREATE POLICY "workflow_events_read"
  ON public.workflow_events FOR SELECT
  USING (
    ticket_id IN (
      SELECT ticket_id FROM public.service_tickets WHERE created_by = auth.uid()
    )
    OR public.get_my_role() IN ('supervisor', 'admin')
  );

COMMIT;

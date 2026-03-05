-- ================================================================
-- FIX: Add missing INSERT/DELETE RLS policies for service_tickets
-- Run AFTER FIX_RLS_RECURSION.sql
--
-- HOW TO RUN:
--   Supabase Dashboard → SQL Editor → New Query → Paste → Run
-- ================================================================

BEGIN;

-- Allow authenticated field technicians to INSERT their own tickets
-- (created_by is set to auth.uid() by the frontend)
DROP POLICY IF EXISTS "tickets_insert" ON public.service_tickets;

CREATE POLICY "tickets_insert"
  ON public.service_tickets FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
  );

-- Allow the ticket owner or a supervisor to delete tickets
DROP POLICY IF EXISTS "tickets_delete" ON public.service_tickets;

CREATE POLICY "tickets_delete"
  ON public.service_tickets FOR DELETE
  USING (
    created_by = auth.uid()
    OR public.get_my_role() IN ('supervisor', 'admin')
  );

-- Also fix decision_logs: backend (Render) needs to INSERT logs.
-- Since backend uses service_role key, this is normally bypassed.
-- But add it for completeness / Supabase direct writes.
DROP POLICY IF EXISTS "logs_insert" ON public.decision_logs;

CREATE POLICY "logs_insert"
  ON public.decision_logs FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- workflow_events INSERT
DROP POLICY IF EXISTS "workflow_events_insert" ON public.workflow_events;

CREATE POLICY "workflow_events_insert"
  ON public.workflow_events FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

COMMIT;

-- Verify RLS is enabled on all tables
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('service_tickets','decision_logs','approval_records','workflow_events','profiles');

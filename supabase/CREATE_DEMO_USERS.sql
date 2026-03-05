-- ================================================================
-- CREATE DEMO AUTH USERS + RESEED ALL DEMO DATA
-- ================================================================
-- WHY: The FULL_SETUP.sql seed data references auth user UUIDs that
--   don't exist yet, so all ticket/log/approval/event INSERTs fail
--   silently due to FK violation on service_tickets.created_by.
--
-- This script:
--   1. Creates 3 demo auth users directly in auth.users (bypasses UI)
--   2. Triggers auto-profile creation via the handle_new_user trigger
--   3. Re-inserts all demo data (ON CONFLICT DO NOTHING = safe to re-run)
--
-- Demo logins after running:
--   Field Tech:   jordan.rivera@cummins.demo / CumminsDemo2026!
--   Field Tech:   sam.chen@cummins.demo      / CumminsDemo2026!
--   Supervisor:   morgan.clarke@cummins.demo / CumminsDemo2026!
--
-- HOW TO RUN:
--   Supabase Dashboard → SQL Editor → New Query → Paste → Run
-- ================================================================

BEGIN;

-- ── Step 1: Create auth users ────────────────────────────────────────────────
-- (Requires pgcrypto - already enabled in Supabase by default)

INSERT INTO auth.users (
  id, instance_id, aud, role,
  email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, is_super_admin,
  confirmation_token, recovery_token
)
VALUES
  -- Jordan Rivera – Field Technician
  (
    '98c93085-9e1a-4a6e-be04-6451b002367b',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'jordan.rivera@cummins.demo',
    crypt('CumminsDemo2026!', gen_salt('bf')),
    NOW(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Jordan Rivera","role":"tech","employee_id":"EMP-1001","site":"Columbus Plant"}'::jsonb,
    NOW(), NOW(), false, '', ''
  ),
  -- Sam Chen – Field Technician
  (
    'e083ed4c-1003-4a41-8689-34d58cec793d',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'sam.chen@cummins.demo',
    crypt('CumminsDemo2026!', gen_salt('bf')),
    NOW(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Sam Chen","role":"tech","employee_id":"EMP-1002","site":"Seymour Plant"}'::jsonb,
    NOW(), NOW(), false, '', ''
  ),
  -- Morgan Clarke – Supervisor
  (
    '2576ab02-56bd-4c30-8c15-8395eb5a175e',
    '00000000-0000-0000-0000-000000000000',
    'authenticated', 'authenticated',
    'morgan.clarke@cummins.demo',
    crypt('CumminsDemo2026!', gen_salt('bf')),
    NOW(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Morgan Clarke","role":"supervisor","employee_id":"MGR-2001","site":"Columbus Plant"}'::jsonb,
    NOW(), NOW(), false, '', ''
  )
ON CONFLICT (id) DO NOTHING;

-- ── Step 2: Create auth identities (required for email sign-in) ──────────────

INSERT INTO auth.identities (
  id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at, provider_id
)
VALUES
  (
    '98c93085-9e1a-4a6e-be04-6451b002367b',
    '98c93085-9e1a-4a6e-be04-6451b002367b',
    '{"sub":"98c93085-9e1a-4a6e-be04-6451b002367b","email":"jordan.rivera@cummins.demo"}'::jsonb,
    'email', NOW(), NOW(), NOW(),
    'jordan.rivera@cummins.demo'
  ),
  (
    'e083ed4c-1003-4a41-8689-34d58cec793d',
    'e083ed4c-1003-4a41-8689-34d58cec793d',
    '{"sub":"e083ed4c-1003-4a41-8689-34d58cec793d","email":"sam.chen@cummins.demo"}'::jsonb,
    'email', NOW(), NOW(), NOW(),
    'sam.chen@cummins.demo'
  ),
  (
    '2576ab02-56bd-4c30-8c15-8395eb5a175e',
    '2576ab02-56bd-4c30-8c15-8395eb5a175e',
    '{"sub":"2576ab02-56bd-4c30-8c15-8395eb5a175e","email":"morgan.clarke@cummins.demo"}'::jsonb,
    'email', NOW(), NOW(), NOW(),
    'morgan.clarke@cummins.demo'
  )
ON CONFLICT (id) DO NOTHING;

-- ── Step 3: Ensure profiles exist (trigger may have run, but just in case) ──

INSERT INTO public.profiles (id, full_name, role, employee_id, site)
VALUES
  ('98c93085-9e1a-4a6e-be04-6451b002367b', 'Jordan Rivera', 'tech',       'EMP-1001', 'Columbus Plant'),
  ('e083ed4c-1003-4a41-8689-34d58cec793d', 'Sam Chen',      'tech',       'EMP-1002', 'Seymour Plant'),
  ('2576ab02-56bd-4c30-8c15-8395eb5a175e', 'Morgan Clarke', 'supervisor', 'MGR-2001', 'Columbus Plant')
ON CONFLICT (id) DO NOTHING;

-- ── Step 4: Re-insert demo service tickets ───────────────────────────────────

INSERT INTO public.service_tickets (
  ticket_id, workflow_id, status, priority, issue_text,
  location_context, assigned_tech, assigned_supervisor,
  evidence_json, offline_created, created_by
) VALUES

('TKT-DEMO-001', 'WF-DEMO-001', 'RESOLVED', 'high',
 'Engine oil pressure warning light on ISX15. Pressure drops to 22 PSI under load. Last oil change 1,200 hrs ago.',
 'Columbus Plant – Bay 3, Unit #C-042', 'Jordan Rivera', 'Morgan Clarke',
 '{"fault_codes":["SPN 100 FMI 1","SPN 100 FMI 18"],"oil_pressure_psi":28,"engine_temp_f":215,"hours_since_service":1200}',
 false, '98c93085-9e1a-4a6e-be04-6451b002367b'),

('TKT-DEMO-002', 'WF-DEMO-002', 'PENDING_APPROVAL', 'high',
 'Coolant leak detected at cylinder head gasket area on ISX15 engine. Coolant loss ~0.5L per 8-hr shift. White smoke from exhaust on cold start.',
 'Seymour Plant – Bay 7, Unit #S-019', 'Sam Chen', 'Morgan Clarke',
 '{"fault_codes":["SPN 110 FMI 0","SPN 111 FMI 1"],"coolant_temp_f":240,"coolant_level":"low","white_smoke":true}',
 false, 'e083ed4c-1003-4a41-8689-34d58cec793d'),

('TKT-DEMO-003', 'WF-DEMO-003', 'IN_PROGRESS', 'medium',
 'Turbocharger boost pressure below spec on QSK50. Boost reads 18 PSI vs expected 26 PSI at rated RPM.',
 'Columbus Plant – Bay 1, Unit #C-007', 'Jordan Rivera', NULL,
 '{"fault_codes":["SPN 102 FMI 18"],"boost_psi":18,"expected_boost_psi":26}',
 false, '98c93085-9e1a-4a6e-be04-6451b002367b'),

('TKT-DEMO-004', 'WF-DEMO-004', 'TRIAGING', 'medium',
 'Intermittent DEF system fault on B6.7 engine. SCR efficiency below 70%, urea dosing unstable.',
 'Seymour Plant – Bay 2, Unit #S-033', 'Sam Chen', NULL,
 '{"fault_codes":["SPN 4364 FMI 18","SPN 3361 FMI 2"],"scr_efficiency_pct":68,"def_level_pct":45}',
 false, 'e083ed4c-1003-4a41-8689-34d58cec793d'),

('TKT-DEMO-005', 'WF-DEMO-005', 'COLLECTING_EVIDENCE', 'low',
 'Unusual vibration at 1400–1600 RPM on ISB 6.7. Vibration isolated to front of engine.',
 'Columbus Plant – Bay 5, Unit #C-088', 'Jordan Rivera', NULL,
 '{"fault_codes":[],"vibration_rpm_range":"1400-1600","location":"front of engine"}',
 false, '98c93085-9e1a-4a6e-be04-6451b002367b'),

('TKT-DEMO-006', 'WF-DEMO-006', 'DRAFT', 'low',
 'Fuel filter clogged indicator light on. Fuel consumption increased ~15% over past week.',
 'Remote Site Alpha – Generator Set #R-004', 'Jordan Rivera', NULL,
 '{"fault_codes":["SPN 95 FMI 1"],"fuel_consumption_increase_pct":15}',
 true, '98c93085-9e1a-4a6e-be04-6451b002367b'),

('TKT-DEMO-007', 'WF-DEMO-007', 'RESOLVED', 'high',
 'Complete engine shutdown on X15 Efficiency Series. Multiple SPN 191 FMI 14 events preceding shutdown.',
 'Columbus Plant – Bay 3, Unit #C-055', 'Sam Chen', 'Morgan Clarke',
 '{"fault_codes":["SPN 191 FMI 14","SPN 970 FMI 9"],"last_shutdown_rpm":0,"engine_hours":8450}',
 false, 'e083ed4c-1003-4a41-8689-34d58cec793d'),

('TKT-DEMO-008', 'WF-DEMO-008', 'PENDING_APPROVAL', 'high',
 'EGR valve stuck open causing excessive smoke and loss of power. Black smoke under load.',
 'Seymour Plant – Bay 9, Unit #S-047', 'Sam Chen', 'Morgan Clarke',
 '{"fault_codes":["SPN 27 FMI 9","SPN 2791 FMI 3"],"egr_differential_kpa":12,"smoke_color":"black"}',
 false, 'e083ed4c-1003-4a41-8689-34d58cec793d')

ON CONFLICT (ticket_id) DO NOTHING;

-- ── Step 5: Re-insert demo decision logs ────────────────────────────────────

INSERT INTO public.decision_logs (
  workflow_id, ticket_id, agent_name, agent_version,
  input_json, output_json, confidence_score, escalation_required, status
) VALUES
('WF-DEMO-001', 'TKT-DEMO-001', 'TriageAgent', '1.0.0',
 '{"issue_text":"Engine oil pressure warning","fault_codes":["SPN 100 FMI 1"]}',
 '{"triage":{"suspected_root_causes":["Worn main bearing shells","Faulty oil pressure sensor"],"risk_level":"high","confidence":0.91},"escalation":{"escalation_required":false}}',
 0.91, false, 'logged'),

('WF-DEMO-002', 'TKT-DEMO-002', 'TriageAgent', '1.0.0',
 '{"issue_text":"Coolant leak at cylinder head gasket","fault_codes":["SPN 110 FMI 0"]}',
 '{"triage":{"suspected_root_causes":["Failed head gasket","Cracked cylinder head"],"risk_level":"high","confidence":0.73},"escalation":{"escalation_required":true,"reason_codes":["LOW_CONFIDENCE","HIGH_RISK_REPAIR"]}}',
 0.73, true, 'pending_approval'),

('WF-DEMO-007', 'TKT-DEMO-007', 'TriageAgent', '1.0.0',
 '{"issue_text":"Complete engine shutdown","fault_codes":["SPN 191 FMI 14"]}',
 '{"triage":{"suspected_root_causes":["Transmission speed sensor failure","CAN bus fault"],"risk_level":"high","confidence":0.88},"escalation":{"escalation_required":false}}',
 0.88, false, 'logged'),

('WF-DEMO-008', 'TKT-DEMO-008', 'TriageAgent', '1.0.0',
 '{"issue_text":"EGR valve stuck open","fault_codes":["SPN 27 FMI 9"]}',
 '{"triage":{"suspected_root_causes":["Failed EGR valve actuator","Clogged EGR cooler"],"risk_level":"high","confidence":0.69},"escalation":{"escalation_required":true,"reason_codes":["LOW_CONFIDENCE","EMISSIONS_COMPLIANCE_RISK"]}}',
 0.69, true, 'pending_approval')

ON CONFLICT DO NOTHING;

-- ── Step 6: Re-insert approval records ──────────────────────────────────────

INSERT INTO public.approval_records (
  decision_log_id, ticket_id, supervisor_id, supervisor_name, action, notes
)
SELECT dl.id, 'TKT-DEMO-001', '2576ab02-56bd-4c30-8c15-8395eb5a175e', 'Morgan Clarke',
  'approved', 'Oil pressure issue confirmed as sensor fault. Cleared for return to service.'
FROM public.decision_logs dl WHERE dl.ticket_id = 'TKT-DEMO-001' AND dl.agent_name = 'TriageAgent'
ON CONFLICT DO NOTHING;

INSERT INTO public.approval_records (
  decision_log_id, ticket_id, supervisor_id, supervisor_name, action, notes
)
SELECT dl.id, 'TKT-DEMO-007', '2576ab02-56bd-4c30-8c15-8395eb5a175e', 'Morgan Clarke',
  'approved', 'CAN bus fault confirmed. ECM reprogrammed. Cleared for operations.'
FROM public.decision_logs dl WHERE dl.ticket_id = 'TKT-DEMO-007' AND dl.agent_name = 'TriageAgent'
ON CONFLICT DO NOTHING;

-- ── Step 7: Re-insert workflow events ────────────────────────────────────────

INSERT INTO public.workflow_events (
  workflow_id, ticket_id, event_type, agent_name, stage,
  confidence, risk_level, reason_codes, payload
) VALUES
('WF-DEMO-001','TKT-DEMO-001','AGENT_COMPLETED','KnowledgeAgent','knowledge_retrieval',NULL,NULL,'{}','{"matched_codes":2}'::jsonb),
('WF-DEMO-001','TKT-DEMO-001','AGENT_COMPLETED','EvidenceAgent','evidence_collection',NULL,NULL,'{}','{"steps_count":3}'::jsonb),
('WF-DEMO-001','TKT-DEMO-001','AGENT_COMPLETED','TriageAgent','triage',0.91,'high','{}','{"confidence":0.91}'::jsonb),
('WF-DEMO-001','TKT-DEMO-001','WORKFLOW_COMPLETED',NULL,'completed',0.91,'high','{}','{"status":"RESOLVED"}'::jsonb),
('WF-DEMO-002','TKT-DEMO-002','AGENT_COMPLETED','TriageAgent','triage',0.73,'high','{}','{"confidence":0.73}'::jsonb),
('WF-DEMO-002','TKT-DEMO-002','ESCALATION_REQUIRED','EscalationAgent','escalation',0.73,'high','{}','{"required_role":"supervisor"}'::jsonb),
('WF-DEMO-008','TKT-DEMO-008','ESCALATION_REQUIRED','EscalationAgent','escalation',0.69,'high','{}','{"required_role":"supervisor"}'::jsonb)
ON CONFLICT DO NOTHING;

COMMIT;

-- ================================================================
-- VERIFY: Run this after to confirm data was inserted
-- ================================================================
-- SELECT 'auth_users' as tbl, count(*) FROM auth.users WHERE email LIKE '%cummins.demo%'
-- UNION ALL SELECT 'profiles', count(*) FROM public.profiles
-- UNION ALL SELECT 'service_tickets', count(*) FROM public.service_tickets
-- UNION ALL SELECT 'decision_logs', count(*) FROM public.decision_logs
-- UNION ALL SELECT 'approval_records', count(*) FROM public.approval_records
-- UNION ALL SELECT 'workflow_events', count(*) FROM public.workflow_events;

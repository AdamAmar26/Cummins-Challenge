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


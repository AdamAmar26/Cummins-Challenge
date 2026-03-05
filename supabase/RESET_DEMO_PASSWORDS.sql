-- ================================================================
-- Reset all demo account passwords to: CumminsTech2026!
-- Run in: Supabase Dashboard → SQL Editor → New Query → Run
-- ================================================================

UPDATE auth.users
SET
  encrypted_password = crypt('CumminsTech2026!', gen_salt('bf')),
  updated_at = NOW()
WHERE email IN (
  'tech1@cummins.demo',
  'tech2@cummins.demo',
  'supervisor@cummins.demo'
);

-- Verify
SELECT email, updated_at FROM auth.users
WHERE email IN ('tech1@cummins.demo','tech2@cummins.demo','supervisor@cummins.demo');

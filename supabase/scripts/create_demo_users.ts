/**
 * Creates demo Supabase Auth users + links them to the seed profiles.
 *
 * Run once after deploying migration 001 + 002:
 *   npx tsx supabase/scripts/create_demo_users.ts
 *
 * Requires:
 *   SUPABASE_URL       — your project URL
 *   SUPABASE_SERVICE_KEY — service_role key (NOT the anon key)
 *
 * Install ts-node/tsx if needed:  npm i -D tsx
 */

import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = process.env.SUPABASE_URL ?? ''
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY ?? ''

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_KEY env vars before running.')
  process.exit(1)
}

// Use service_role client — bypasses RLS for admin operations
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})

const DEMO_USERS = [
  {
    email: 'tech1@cummins.demo',
    password: 'CumminsTech2026!',
    full_name: 'Jordan Rivera',
    role: 'tech',
    employee_id: 'EMP-1001',
    site: 'Columbus Plant',
    // Must match the placeholder UUID in 002_seed_demo_data.sql
    placeholder_id: '00000000-0000-0000-0000-000000000001',
  },
  {
    email: 'tech2@cummins.demo',
    password: 'CumminsTech2026!',
    full_name: 'Sam Chen',
    role: 'tech',
    employee_id: 'EMP-1002',
    site: 'Seymour Plant',
    placeholder_id: '00000000-0000-0000-0000-000000000002',
  },
  {
    email: 'supervisor@cummins.demo',
    password: 'CumminsSuper2026!',
    full_name: 'Morgan Clarke',
    role: 'supervisor',
    employee_id: 'MGR-2001',
    site: 'Columbus Plant',
    placeholder_id: '00000000-0000-0000-0000-000000000010',
  },
]

async function main() {
  for (const u of DEMO_USERS) {
    console.log(`\nCreating user: ${u.email}`)

    // 1. Create auth user
    const { data, error } = await supabase.auth.admin.createUser({
      email: u.email,
      password: u.password,
      email_confirm: true,
      user_metadata: {
        full_name: u.full_name,
        role: u.role,
        employee_id: u.employee_id,
        site: u.site,
      },
    })

    if (error) {
      console.error(`  ✗ Auth user creation failed: ${error.message}`)
      continue
    }

    const realId = data.user.id
    console.log(`  ✓ Auth user created: ${realId}`)

    // 2. Upsert profile with the real UUID
    const { error: profileError } = await supabase
      .from('profiles')
      .upsert({
        id: realId,
        full_name: u.full_name,
        role: u.role,
        employee_id: u.employee_id,
        site: u.site,
      })

    if (profileError) {
      console.error(`  ✗ Profile upsert failed: ${profileError.message}`)
    } else {
      console.log(`  ✓ Profile upserted`)
    }

    // 3. Migrate seed tickets/logs that used the placeholder UUID
    if (u.role === 'tech') {
      const { error: ticketError } = await supabase
        .from('service_tickets')
        .update({ created_by: realId })
        .eq('created_by', u.placeholder_id)

      if (ticketError) {
        console.warn(`  ⚠ Ticket migration failed: ${ticketError.message}`)
      } else {
        console.log(`  ✓ Seed tickets migrated to real UUID`)
      }
    }
  }

  console.log('\n\nDemo users ready! Login credentials:')
  console.log('  Field tech 1:  tech1@cummins.demo     / CumminsTech2026!')
  console.log('  Field tech 2:  tech2@cummins.demo     / CumminsTech2026!')
  console.log('  Supervisor:    supervisor@cummins.demo / CumminsSuper2026!')
}

main().catch(console.error)

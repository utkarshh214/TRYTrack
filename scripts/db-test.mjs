import { PGlite } from '@electric-sql/pglite'
import { readFile, readdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const db = new PGlite()

await db.exec(`create role anon; create role authenticated; create schema auth;
create table auth.users(id uuid primary key,raw_user_meta_data jsonb,email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql as $$ select current_setting('tt.actor',true)::uuid $$;`)
for (const f of (await readdir('supabase/migrations')).filter((f) => f.endsWith('.sql')).sort())
  await db.exec(await readFile('supabase/migrations/' + f, 'utf8'))
const users = {}
for (const actor of ['S02', 'D01', 'A01', 'R01', 'none']) {
  users[actor] = crypto.randomUUID()
  await db.query('insert into auth.users(id) values ($1)', [users[actor]])
  await db.query('update tt.people set account=$1 where code=$2', [users[actor], actor])
}
async function rpc(actor, cmd = 'read', payload = {}) {
  return db.transaction(async (x) => {
    await x.query("select set_config('tt.actor',$1,true)", [users[actor]])
    await x.exec('set local role authenticated')
    return (
      await x.query('select public.trytrack($1,$2) as answer', [cmd, JSON.stringify(payload)])
    ).rows[0].answer
  })
}
await assert.rejects(rpc('none'), /not assigned/)
await assert.rejects(
  db.transaction(async (x) => x.exec('set local role authenticated;select * from tt.people')),
  /permission denied/,
)
await assert.rejects(
  db.transaction(async (x) => x.exec("set local role anon;select public.trytrack('read')")),
  /permission denied/,
)
const body = {
  serial: 'B-1088',
  version: 0,
  condition: 'marked',
  receiver: 'S02',
  id: crypto.randomUUID(),
}
await assert.rejects(rpc('A01', 'request', body), /unavailable/)
assert.equal((await rpc('D01', 'request', body)).status, 'pending')
assert.equal((await rpc('D01', 'request', body)).status, 'pending')
await assert.rejects(rpc('D01', 'request', { ...body, id: crypto.randomUUID() }), /awaiting/)
await assert.rejects(rpc('D01', 'confirm', body), /unavailable/)
assert.equal((await rpc('R01')).pending.length, 0)
assert.equal((await rpc('S02', 'confirm', body)).status, 'confirmed')
assert.equal((await rpc('S02', 'confirm', body)).status, 'confirmed')
assert.equal((await rpc('D01')).receipts.length, 1)
assert.equal((await rpc('R01')).packs.length, 0)
await assert.rejects(rpc('D01', 'request', { ...body, id: crypto.randomUUID() }), /Custody changed/)
const issue = {
  serial: 'B-1200',
  version: 0,
  condition: 'clear',
  receiver: 'D01',
  id: crypto.randomUUID(),
}
await rpc('S02', 'request', issue)
await db.exec("update tt.transfers set expires=now()-interval '2 minutes' where status='pending'")
assert.equal((await rpc('D01', 'confirm', issue)).status, 'expired')
for (const [action, actor] of [
  ['cancel', 'S02'],
  ['decline', 'D01'],
  ['confirm', 'D01'],
]) {
  issue.id = crypto.randomUUID()
  await rpc('S02', 'request', issue)
  await rpc(actor, action, issue)
}
assert.equal((await rpc('D01')).packs[0].serial, 'B-1200')
assert.equal((await rpc('S02')).receipts.length, 2)
const admin = await rpc('A01')
assert.equal(admin.packs.length, 155)
assert.equal(admin.stations.length, 5)
assert.equal((await rpc('D01')).people.length, 0)
await db.query('update auth.users set raw_user_meta_data=$1,email_confirmed_at=now() where id=$2', [
  { full_name: 'Fixture', kind: 'admin' },
  users.none,
])
const pending = (await rpc('none')).me
assert.equal(pending.status, 'pending')
assert.equal(pending.kind, 'driver')
const grant = { code: pending.code, kind: 'station', station: 'S03', status: 'active' }
await assert.rejects(rpc('none', 'manage', grant), /inactive/)
await assert.rejects(rpc('D01', 'manage', grant), /unavailable/)
await rpc('A01', 'manage', grant)
const third = await rpc('none')
assert.equal(third.me.station, 'S03')
assert.equal(third.packs.length, 35)
assert.equal(third.receipts.length, 0)
assert.equal(third.incidents.length, 0)
await assert.rejects(
  rpc('none', 'report', { serial: 'B-1088', category: 'damage', note: 'foreign' }),
  /unavailable/,
)
const repair = (who, action) => rpc(who, 'repair', { serial: 'B-1088', action, note: 'Fixture' })
await repair('S02', 'send')
await assert.rejects(repair('none', 'receive'), /unavailable/)
await repair('R01', 'receive')
await assert.rejects(repair('R01', 'request_return'), /unavailable/)
await repair('R01', 'inspect')
await repair('R01', 'request_return')
await assert.rejects(repair('R01', 'approve_return'), /unavailable/)
await assert.rejects(repair('S02', 'accept_return'), /unavailable/)
await repair('A01', 'approve_return')
await repair('S02', 'accept_return')
assert.equal((await rpc('R01')).repairs[0].status, 'completed')
const id = (await rpc('D01')).incidents[0].id
const respond = (who, action) => rpc(who, 'case', { id, action, note: 'Fixture statement' })
await assert.rejects(respond('none', 'statement'), /unavailable/)
await assert.rejects(respond('D01', 'decision'), /unavailable/)
await respond('A01', 'request')
await respond('D01', 'statement')
await respond('S02', 'statement')
await respond('A01', 'decision')
await respond('D01', 'appeal')
assert.equal((await rpc('A01')).incidents.find((x) => x.id === id).status, 'appealed')
await assert.rejects(rpc('none', 'audit', { serials: ['B-1088'] }), /foreign/)
await rpc('none', 'audit', { serials: third.packs.slice(1).map((p) => p.serial) })
assert.equal((await rpc('none')).incidents.length, 1)
await rpc('S02', 'report', {
  serial: 'B-1201',
  category: 'emergency',
  note: 'Physical verification',
})
await rpc('D01', 'request', {
  ...body,
  condition: 'clear',
  id: crypto.randomUUID(),
  serial: 'B-1200',
  version: 1,
  receiver: 'S03',
})
await rpc('none', 'confirm', { id: (await rpc('none')).pending[0].id })
assert.equal((await rpc('none')).packs.find((p) => p.serial === 'B-1200').holder, 'S03')
assert(!(await rpc('S02')).packs.some((p) => p.serial === 'B-1200'))
await rpc('A01', 'manage', { ...grant, status: 'disabled' })
assert.equal((await rpc('none')).packs.length, 0)
await assert.rejects(rpc('none', 'profile', { label: 'Example' }), /inactive/)
await rpc('A01', 'manage', grant)
const lost = await rpc('none', 'report', {
  serial: 'B-1200',
  category: 'missing',
  note: 'Missing from shelf',
})
await assert.rejects(
  rpc('A01', 'case', { id: lost.id, action: 'recover', note: 'Early approval' }),
  /unavailable/,
)
await rpc('none', 'case', { id: lost.id, action: 'found', note: 'Verified serial in station' })
await rpc('A01', 'case', { id: lost.id, action: 'recover', note: 'Receipt checked' })
assert.equal((await rpc('none')).packs.find((p) => p.serial === 'B-1200').state, 'inspection')
await db.close()
console.log(
  'PASS PostgreSQL access, custody, conflicts, receipts, onboarding, cross-station isolation, audits, incidents, appeals, repair gates and disabled users',
)

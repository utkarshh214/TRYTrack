import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const db = new PGlite()
const migration = await readFile('supabase/migrations/202701010001_custody.sql', 'utf8')
await db.exec(`create role anon; create role authenticated; create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$ select current_setting('tt.actor',true)::uuid $$;`)
await db.exec(migration)
const users = {}
for (const actor of ['S02', 'D01', 'A01', 'R01', 'none']) {
  users[actor] = crypto.randomUUID()
  await db.query('insert into auth.users values ($1)', [users[actor]])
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
assert.equal((await rpc('R01')).packs[0].state, 'inspection')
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
await db.close()
console.log(
  'PASS PostgreSQL access, role separation, idempotency, conflicts, inspection, expiry, cancellation, rejection and receipts',
)

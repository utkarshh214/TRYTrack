/// <reference types="vite/client" />
import { createClient } from '@supabase/supabase-js'
import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { ShieldCheck, ArrowRight, RefreshCw, LogOut, BatteryCharging, Clock3 } from 'lucide-react'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const client =
  url && key?.startsWith('sb_publishable_')
    ? createClient(url, key, { auth: { detectSessionInUrl: false } })
    : null
type Pack = { serial: string; state: string; holder: string; version: number }
type Transfer = {
  id: string
  serial: string
  sender: string
  receiver: string
  condition: string
  expires: string
}
type Receipt = Omit<Transfer, 'id' | 'expires'> & {
  transfer_id: string
  confirmed: string
  result: string
}
type Snapshot = {
  me: { label: string; code: string; kind: string }
  packs: Pack[]
  pending: Transfer[]
  receipts: Receipt[]
}
const ist = (date: string) =>
  new Date(date).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'medium',
  }) + ' IST'
function SignIn() {
  const [register, change] = useState(false),
    [busy, set] = useState(false),
    [message, say] = useState('')
  return (
    <div className="max-w-md mx-auto card grid gap-4 mt-10">
      <ShieldCheck size={36} color="teal" />
      <h1>{register ? 'Create a pilot account' : 'Pilot sign-in'}</h1>
      <p>Use your assigned email. Only enrolled accounts can access custody records.</p>
      {!client ? (
        <p role="alert">
          Pilot unavailable. Configure the project URL and publishable key in .env.local and
          rebuild.
        </p>
      ) : (
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault()
            const data = new FormData(e.currentTarget)
            const fields = {
              email: String(data.get('email')).trim(),
              password: String(data.get('password')),
            }
            set(true)
            say('')
            try {
              const { error } = register
                ? await client!.auth.signUp(fields)
                : await client!.auth.signInWithPassword(fields)
              if (error) say(error.message)
              else if (register)
                say(
                  'Check your inbox for the confirmation link. Return here to sign in after verification.',
                )
            } catch {
              say('Could not reach Supabase. Retry when online.')
            } finally {
              set(false)
            }
          }}
        >
          <label>
            Email
            <input type="email" name="email" required autoComplete="email" />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              required
              minLength={register ? 12 : 1}
              autoComplete={register ? 'new-password' : 'current-password'}
            />
          </label>
          {register && (
            <small>
              Use a unique password of at least 12 characters. Registration sends a verification
              email.
            </small>
          )}
          <button className="btn" disabled={busy}>
            {register ? 'Send verification email' : 'Sign in'}
          </button>
          <button
            className="btn secondary"
            type="button"
            disabled={busy}
            onClick={() => {
              change(!register)
              say('')
            }}
          >
            {register ? 'Back to sign in' : 'Create pilot account'}
          </button>
          <p role="status">{message}</p>
        </form>
      )}
    </div>
  )
}
function Desk() {
  const [data, show] = useState<Snapshot>(),
    [error, warn] = useState(''),
    [message, say] = useState(''),
    [busy, block] = useState(false)
  const [selected, select] = useState(''),
    [condition, mark] = useState('clear')
  const sequence = useRef(0)
  const retry = useRef<{ key: string; id: string } | null>(null)
  async function refresh() {
    const version = ++sequence.current
    const response = await client!.rpc('trytrack', { cmd: 'read' })
    if (version !== sequence.current) return
    if (response.error) {
      show(undefined)
      warn(response.error.message)
      return
    }
    warn('')
    show(response.data as Snapshot)
  }
  useEffect(() => {
    void refresh()
    const timer = setInterval(() => {
      if (!document.hidden) void refresh()
    }, 5000)
    window.addEventListener('focus', refresh)
    return () => {
      ++sequence.current
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  async function act(cmd: string, payload: Record<string, unknown>) {
    block(true)
    say('')
    try {
      const { data: result, error } = await client!.rpc('trytrack', { cmd, payload })
      if (error) {
        say(error.message)
        if (error.code) retry.current = null
      } else {
        retry.current = null
        select('')
        mark('clear')
        say('Server response · ' + result.status)
      }
      await refresh()
    } catch {
      say('Response unavailable. Refresh before retrying.')
    } finally {
      block(false)
    }
  }
  const me = data?.me
  const driver = me?.kind === 'driver'
  const recipient = driver ? 'S02' : 'D01'
  const pack = data?.packs.find((p) => p.serial === selected && p.holder === me?.code)
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div>
          <small>SUPABASE · PILOT INVENTORY</small>
          <h1>{me ? me.label + ' · ' + me.code : 'Account access'}</h1>
        </div>
        <div className="flex gap-2">
          <button className="btn secondary" onClick={() => refresh()}>
            <RefreshCw size={16} />
            Refresh
          </button>
          <button
            className="btn secondary"
            onClick={async () => {
              const { error } = await client!.auth.signOut({ scope: 'local' })
              if (error) say(error.message)
            }}
          >
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </div>
      {error && (
        <div className="card" role="alert">
          {error}
        </div>
      )}
      {message && (
        <p className="card" role="status">
          {message}
        </p>
      )}
      {!data && !error && <p>Loading server records…</p>}
      {data && (
        <>
          <div className="rounded-3xl bg-teal-950 text-white p-6 grid grid-cols-2 sm:grid-cols-3 gap-4">
            {[
              [data.packs.length, 'Visible packs'],
              [data.pending.length, 'Pending'],
              [data.receipts.length, 'Recent receipts'],
            ].map(([n, title]) => (
              <div key={title}>
                <strong className="text-3xl block">{n}</strong>
                {title}
              </div>
            ))}
          </div>
          <div className="grid gap-5 md:grid-cols-2 items-start">
            <section className="card grid gap-4">
              <h2 className="flex gap-2 items-center">
                <BatteryCharging />
                Battery custody
              </h2>
              {data.packs.map((p) => {
                const available =
                  (driver && p.state === 'issued') ||
                  (me?.kind === 'station' && p.state === 'available')
                const locked = data.pending.some((t) => t.serial === p.serial)
                return (
                  <div
                    key={p.serial}
                    className="flex flex-wrap justify-between items-center gap-2 border-t pt-3 border-slate-200"
                  >
                    <div>
                      <strong>{p.serial}</strong>
                      <p>
                        {p.holder} · {p.state} · v{p.version}
                      </p>
                    </div>
                    {available && !locked && (
                      <button
                        className="btn secondary"
                        onClick={() => {
                          select(p.serial)
                          mark('clear')
                        }}
                      >
                        {driver ? 'Return' : 'Issue'} {p.serial}
                      </button>
                    )}
                  </div>
                )
              })}
              {!data.packs.length && <p>No packs assigned.</p>}
              {pack && !data.pending.some((t) => t.serial === selected) && (
                <div className="grid gap-3 border-t pt-4 border-slate-200">
                  <h3>
                    {pack.serial} · {me?.code} → {recipient}
                  </h3>
                  {driver && (
                    <label>
                      Condition
                      <select value={condition} onChange={(e) => mark(e.target.value)}>
                        <option value="clear">No visible marks</option>
                        <option value="marked">Visible damage</option>
                      </select>
                    </label>
                  )}
                  <p>
                    Only confirm after checking the physical ID. The other party has two minutes to
                    accept.
                  </p>
                  <button
                    className="btn"
                    disabled={busy}
                    onClick={() => {
                      const payload = {
                        serial: selected,
                        version: pack.version,
                        receiver: recipient,
                        condition,
                      }
                      const key = JSON.stringify(payload)
                      if (retry.current?.key !== key)
                        retry.current = { key, id: crypto.randomUUID() }
                      void act('request', { ...payload, id: retry.current.id })
                    }}
                  >
                    Request handover <ArrowRight size={17} />
                  </button>
                  <button onClick={() => select('')}>Back</button>
                </div>
              )}
            </section>
            <section className="card grid gap-4">
              <h2 className="flex items-center gap-2">
                <Clock3 />
                Awaiting confirmation
              </h2>
              {!data.pending.length && <p>No pending requests.</p>}
              {data.pending.map((t) => (
                <div key={t.id} className="grid gap-3 border-t pt-4 border-slate-200">
                  <strong>
                    {t.serial} · {t.sender} → {t.receiver}
                  </strong>
                  <p>
                    Condition · {t.condition}
                    <br />
                    Expires {ist(t.expires)}
                  </p>
                  {t.receiver === me?.code && (
                    <>
                      <button
                        className="btn"
                        disabled={busy}
                        onClick={() => act('confirm', { id: t.id })}
                      >
                        Confirm receipt
                      </button>
                      <button
                        className="btn secondary"
                        disabled={busy}
                        onClick={() => act('decline', { id: t.id })}
                      >
                        Decline
                      </button>
                    </>
                  )}
                  {t.sender === me?.code && (
                    <button
                      className="btn secondary"
                      disabled={busy}
                      onClick={() => act('cancel', { id: t.id })}
                    >
                      Cancel request
                    </button>
                  )}
                </div>
              ))}
              <small>Refreshes every 5 seconds while this page is visible.</small>
            </section>
          </div>
          <section className="card grid gap-4">
            <h2>Confirmed handovers</h2>
            {!data.receipts.length && <p>Both parties must confirm before a receipt appears.</p>}
            {data.receipts.map((r) => (
              <details key={r.transfer_id} className="border-t border-slate-200 pt-3">
                <summary>
                  {r.serial} · {r.sender} → {r.receiver} · {ist(r.confirmed)}
                </summary>
                <p className="break-all my-3">Receipt {r.transfer_id}</p>
                <p>
                  {r.condition} · {r.result}
                </p>
                <a
                  className="btn secondary mt-2"
                  href={
                    'data:application/json;charset=utf-8,' +
                    encodeURIComponent(JSON.stringify(r, null, 2))
                  }
                  download={r.transfer_id + '.json'}
                >
                  Save receipt
                </a>
              </details>
            ))}
          </section>
        </>
      )}
    </div>
  )
}
export default function Pilot() {
  const [user, set] = useState<string | null | undefined>(client ? undefined : null)
  useEffect(() => {
    if (!client) return
    const { data } = client.auth.onAuthStateChange((_, session) => set(session?.user.id ?? null))
    return () => data.subscription.unsubscribe()
  }, [])
  return (
    <main
      className="workspace min-h-screen p-4 sm:p-8"
      style={{ display: 'block', background: 'linear-gradient(130deg,#e0f6ef,#eef5ff)' }}
    >
      <div className="max-w-5xl mx-auto">
        <nav className="flex items-center justify-between mb-8">
          <Link className="brand text-2xl" to="/">
            TRYTrack
          </Link>
          <Link to="/login">Sample demo ↗</Link>
        </nav>
        {user === undefined ? <p>Checking session…</p> : user ? <Desk key={user} /> : <SignIn />}
      </div>
    </main>
  )
}

import { useState } from 'react'
import { Link } from 'react-router'
import { ShieldCheck, PackageSearch, ShieldAlert } from 'lucide-react'
import { type Case, useDemo } from './demo'
import { Modal } from './ui'
import { active, station } from './seed'
import { emergency, findings, recover, supervise } from './workflows'

export function ExceptionForm() {
  const { d, update } = useDemo()
  const [open, set] = useState(false),
    [error, say] = useState('')
  const p = active(d)
  const ref = d.receipts.find((r) => r.pack === p?.id)
  return (
    <>
      <button
        className="btn secondary"
        onClick={() => {
          set(true)
          say('')
        }}
      >
        <ShieldAlert size={17} />
        Emergency return
      </button>
      {open && (
        <Modal title="Emergency return" onClose={() => set(false)}>
          {p ? (
            <form
              className="grid gap-3"
              onSubmit={(e) => {
                e.preventDefault()
                const f = new FormData(e.currentTarget)
                const read = (k: string) => String(f.get(k) ?? '').trim()
                const patch = emergency(
                  d,
                  read('serial').toUpperCase(),
                  read('reference').toUpperCase(),
                  read('reason'),
                  read('note'),
                  read('reason') === 'No internet',
                )
                if (!patch)
                  return say(
                    'Check both IDs and resolve any open handover, exception or hold first.',
                  )
                update(
                  patch,
                  read('reason') === 'No internet'
                    ? 'Draft saved in this tab'
                    : 'Supervisor review requested',
                )
                set(false)
              }}
            >
              <p>
                Demo · Rahul · {p.id} · issue receipt {ref?.id}. No custody change before review.
              </p>
              <label>
                Exception reason
                <select name="reason">
                  {[
                    'Phone battery dead',
                    'No internet',
                    'Damaged QR',
                    'No smartphone',
                    'Wrong battery scanned',
                  ].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label>
                Manual serial
                <input name="serial" required />
              </label>
              <label>
                Issue receipt ID
                <input name="reference" required />
              </label>
              <label>
                Witness and reason
                <textarea
                  name="note"
                  required
                  maxLength={300}
                  placeholder="Use fictional details only"
                />
              </label>
              <label>
                <input type="checkbox" required /> I checked the physical label and witnessed the
                signed return.
              </label>
              <small>
                Offline simulation saves a draft until you select Reconnect. Refresh clears it.
              </small>
              {error && <p role="alert">{error}</p>}
              <button className="btn">Record exception</button>
            </form>
          ) : (
            <p>No active driver pack.</p>
          )}
        </Modal>
      )}
    </>
  )
}
export function Queue() {
  const { d } = useDemo()
  const list = d.cases.filter(
    (c) =>
      !c.decision &&
      (c.exception ||
        c.recovery ||
        c.type === 'Missing' ||
        c.id.startsWith('A') ||
        c.description.startsWith('Custody check')) &&
      !(d.role === 'admin' && c.exception?.phase === 'Draft'),
  )
  return (
    <section className="card grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2">
          <PackageSearch size={20} />
          Operations queue · {list.length}
        </h2>
        {d.role === 'station' && <ExceptionForm />}
      </div>
      {list.map((c) => (
        <Link
          key={c.id}
          className="flex flex-wrap items-center justify-between gap-2 py-2 border-t border-slate-200"
          to={'/review/' + c.id}
        >
          <strong>
            {c.pack} · #{c.id}
          </strong>
          <span>
            {c.exception
              ? 'Manual return · ' + c.exception.phase
              : (c.recovery?.phase ??
                (c.type === 'Missing' ? 'Start recovery' : 'Verify discrepancy'))}{' '}
            →
          </span>
        </Link>
      ))}
      {!list.length && <small>No outstanding exceptions or recoveries.</small>}
    </section>
  )
}
export function Findings({ file }: { file: Case }) {
  const { d } = useDemo()
  return (
    <section className="card">
      <h2>Investigation findings</h2>
      <small>Rule-based review · sample records</small>
      <dl>
        {findings(d, file).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
export function Workflow({ file: c }: { file: Case }) {
  const { d, update, enter } = useDemo()
  const [message, say] = useState('')
  const [checked, check] = useState(false)
  const r = c.recovery,
    e = c.exception
  if (!r && !e && c.type !== 'Missing' && !c.id.startsWith('A')) return null
  function apply(patch: Partial<typeof d> | undefined, msg: string) {
    if (!patch) return say('Blocked. Check the serial, role and current custody record.')
    update(patch, msg)
    say(msg)
    check(false)
  }
  const admin = d.role === 'admin',
    operator = d.role === 'station'
  const switcher = (role: 'station' | 'admin') => (
    <button className="btn secondary" onClick={() => enter(role)}>
      Switch to {role}
    </button>
  )
  return (
    <section className="card grid gap-3">
      <h2 className="flex gap-2 items-center">
        <ShieldCheck size={18} />
        {e ? 'Manual return' : 'Battery recovery'}
      </h2>
      <strong>{e?.phase ?? r?.phase ?? (c.decision ? 'Closed' : 'Review discrepancy')}</strong>
      {e && (
        <p>
          Receipt {e.reference} · {e.reason}
        </p>
      )}
      {r && (
        <p>
          Last holder at alert · {r.prior}
          <br />
          {r.site && r.site + ' · ' + r.condition + ' · '}
          {r.phase === 'Released' ? 'Returned to inventory' : 'Issue blocked'}
        </p>
      )}
      {!c.decision && (
        <>
          {e?.phase === 'Draft' && operator && (
            <button
              className="btn"
              onClick={() =>
                apply(supervise(d, c.id, 'submit'), 'Reconnected · supervisor notified')
              }
            >
              Reconnect and submit
            </button>
          )}
          {e?.phase === 'Submitted' &&
            (admin ? (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(ev) => check(ev.target.checked)}
                  />{' '}
                  I verified the witness note and issue receipt.
                </label>
                <button
                  className="btn"
                  disabled={!checked}
                  onClick={() =>
                    apply(supervise(d, c.id, 'approve'), 'Return approved · inspection hold')
                  }
                >
                  Approve manual return
                </button>
                <button
                  className="btn secondary"
                  onClick={() => apply(supervise(d, c.id, 'reject'), 'Request rejected')}
                >
                  Reject exception
                </button>
              </>
            ) : (
              operator && switcher('admin')
            ))}
          {!e &&
            !r &&
            (admin ? (
              <button
                className="btn"
                onClick={() =>
                  apply(recover(d, c.id, 'start'), 'Operations notified · issuance locked')
                }
              >
                Start recovery
              </button>
            ) : (
              operator && switcher('admin')
            ))}
          {r?.phase === 'Searching' &&
            (operator ? (
              <form
                className="grid gap-3"
                onSubmit={(event) => {
                  event.preventDefault()
                  const f = new FormData(event.currentTarget)
                  apply(
                    recover(
                      d,
                      c.id,
                      'locate',
                      String(f.get('serial')).trim().toUpperCase(),
                      String(f.get('site')),
                      String(f.get('condition')),
                    ),
                    'Arrival recorded · approval pending',
                  )
                }}
              >
                <label>
                  Arrival station
                  <select name="site">
                    <option>{r.prior === station ? 'Faridabad 04' : station}</option>
                    <option>{r.prior === station ? station : 'Faridabad 04'}</option>
                  </select>
                </label>
                <label>
                  Simulated scan ID
                  <input required name="serial" placeholder={c.pack} />
                </label>
                <label>
                  Inspection result
                  <select name="condition" required defaultValue="">
                    <option disabled value="">
                      Select condition
                    </option>
                    <option>Clear</option>
                    <option>Visible damage</option>
                  </select>
                </label>
                <label>
                  <input type="checkbox" required /> Physical serial matches the scanned label
                </label>
                <button className="btn">Verify arrival</button>
              </form>
            ) : (
              admin && switcher('station')
            ))}
          {r?.phase === 'Located' &&
            (admin ? (
              <button
                className="btn"
                onClick={() =>
                  apply(recover(d, c.id, 'release'), 'Recovery recorded · report ready')
                }
              >
                {r.condition === 'Clear' ? 'Approve recovery' : 'Route to inspection'}
              </button>
            ) : (
              operator && switcher('admin')
            ))}
        </>
      )}
      {r?.phase === 'Released' && (
        <small>Download report above for the full recovery history.</small>
      )}
      {message && <span role="status">{message}</span>}
    </section>
  )
}

export function Sites() {
  const { d } = useDemo()
  const [place, choose] = useState(station)
  const [cost, set] = useState(40000)
  const missing = d.packs.filter((p) => p.status === 'Missing').length
  return (
    <section className="card grid gap-3">
      <h2>Station network</h2>
      <small>Illustrative route · last reported locations, no GPS</small>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {[station, 'Faridabad 04', 'Sector 16'].map((site) => (
          <button
            key={site}
            className={'btn ' + (place === site ? '' : 'secondary')}
            aria-pressed={place === site}
            onClick={() => choose(site)}
          >
            {site} · {d.packs.filter((p) => p.location === site).length}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {d.packs
          .filter((p) => p.location === place)
          .map((p) => (
            <Link
              className="p-2 rounded-xl border border-slate-200"
              to={'/passport/' + p.id}
              key={p.id}
            >
              {p.id} · {p.status}
            </Link>
          ))}
      </div>
      <details>
        <summary className="cursor-pointer font-bold">Estimate financial exposure</summary>
        <div className="grid gap-2 mt-3">
          <label>
            Assumed replacement cost per battery (₹)
            <input
              type="number"
              min="0"
              max="10000000"
              value={cost}
              onChange={(e) => set(Math.min(10000000, Math.max(0, Number(e.target.value))))}
            />
          </label>
          <strong>
            {missing} missing × ₹{cost.toLocaleString('en-IN')} = ₹
            {(missing * cost).toLocaleString('en-IN')}
          </strong>
          <small>Hypothetical exposure only. No confirmed loss or savings.</small>
        </div>
      </details>
    </section>
  )
}

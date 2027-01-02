import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import type { Incident, OpsProps, Snapshot } from './model'
import { Check, Minus } from 'lucide-react'

export function when(time: string) {
  return (
    new Date(time).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    }) + ' IST'
  )
}
export function ActivityLog({ data, id }: { data: Snapshot; id: string }) {
  const events = data.activity
    .filter((a) => a.ref === id)
    .sort((a, b) => Date.parse(a.created) - Date.parse(b.created))
  if (!events.length) return <small className="muted">No visible follow-up yet.</small>
  return (
    <ol className="grid gap-3">
      {events.map((e) => (
        <li key={e.id} className="border-l-2 border-teal-500 pl-3">
          <small className="muted">
            {when(e.created)} · {e.actor}
          </small>
          <p className="capitalize font-semibold">{e.action.replaceAll('_', ' ')}</p>
          <p className="whitespace-pre-wrap">{e.note}</p>
        </li>
      ))}
    </ol>
  )
}
export function CaseWorkspace({
  data,
  busy,
  act,
  item,
  passport,
}: { item: Incident; passport: () => void } & OpsProps) {
  const [note, set] = useState('')
  const [choice, pick] = useState('')
  const { me } = data
  const pack = data.packs.find((p) => p.serial === item.serial)
  const receipts = data.receipts
    .filter((r) => r.serial === item.serial && Date.parse(r.confirmed) <= Date.parse(item.created))
    .sort((a, b) => Date.parse(b.confirmed) - Date.parse(a.confirmed))
  const latest = receipts[0]
  const events = data.activity.filter((e) => e.ref === item.id)
  const pending = data.pending.filter((p) => p.serial === item.serial)
  const closed = item.status === 'closed'
  const emergency = item.category === 'emergency'
  const actions: Record<string, string> =
    me.kind === 'admin' && !closed
      ? emergency
        ? { request: 'Request evidence', approve: 'Approve exception', reject: 'Reject exception' }
        : {
            request: 'Request evidence',
            decision: item.status === 'appealed' ? 'Resolve appeal' : 'Record decision',
          }
      : me.kind === 'driver' && closed
        ? { appeal: 'Appeal decision' }
        : !closed && ['driver', 'station'].includes(me.kind)
          ? { statement: 'Add statement' }
          : {}
  if (item.category === 'missing' && item.status === 'open') {
    if (me.kind === 'station') actions.found = 'Confirm serial and physical recovery'
    if (me.kind === 'admin') {
      delete actions.decision
      if (events.some((e) => e.action === 'found'))
        actions.recover = 'Approve recovery into inspection'
    }
  }
  const checks: [string, boolean][] = [
    ['Incident description', !!item.description],
    ['Prior receipt', !!latest],
    ['Supporting statement', events.some((e) => e.action === 'statement')],
  ]
  const score = Math.round((100 * checks.filter(([, found]) => found).length) / checks.length)
  const suggestion = closed
    ? 'Review the outcome and any available appeal options.'
    : !latest
      ? 'Request a handover receipt from both parties.'
      : !checks[2][1]
        ? 'Collect an account from the people involved.'
        : 'Compare statements with the transfer record before deciding.'
  return (
    <div className="grid gap-4 items-start md:grid-cols-2 xl:grid-cols-3">
      <div className="min-w-0 grid gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <h3>
            {item.serial} · {item.category}
          </h3>
          <Badge tone={closed ? 'green' : 'amber'}>{item.status}</Badge>
        </div>
        <small className="muted">
          Reported by {item.author} · {when(item.created)}
        </small>
        <p>{item.description}</p>
        <div className="rounded-xl bg-slate-50 p-3 text-sm">
          <p>Recorded holder now · {pack?.holder ?? 'Not visible'}</p>
          <p>Station · {item.station ?? 'Unknown'}</p>
          <p>Last visible recipient before report · {latest?.receiver ?? 'Unknown'}</p>
        </div>
        <button className="btn secondary" onClick={passport}>
          View battery passport
        </button>
        {receipts.slice(0, 3).map((r) => (
          <details key={r.transfer_id}>
            <summary>
              {r.sender} → {r.receiver} · {when(r.confirmed)}
            </summary>
            <small>
              Confirmed · {r.condition} · {r.transfer_id}
            </small>
          </details>
        ))}
        {pending.map((p) => (
          <p key={p.id}>
            Awaiting {p.receiver} · transfer from {p.sender} unconfirmed
          </p>
        ))}
      </div>
      <div className="min-w-0 grid gap-3">
        <h3>Investigation timeline</h3>
        <ActivityLog data={data} id={item.id} />
      </div>
      <div className="min-w-0 grid gap-3 md:col-span-2 xl:col-span-1">
        <div className="bg-teal-950 text-white rounded-2xl p-4 grid gap-2">
          <strong>Visible evidence · {score}%</strong>
          <progress
            className="w-full accent-teal-300"
            aria-label="Evidence completeness"
            max={100}
            value={score}
          />
          {checks.map(([label, ok]) => (
            <span className="inline-flex gap-2 text-sm" key={label}>
              {ok ? <Check /> : <Minus />}
              {label} · {ok ? 'present' : 'unavailable'}
            </span>
          ))}
          <small className="text-teal-100">
            Based on visible records only. Completeness cannot establish fault.
          </small>
        </div>
        <p>{suggestion}</p>
        {!!Object.keys(actions).length && (
          <form
            className="grid gap-3"
            onSubmit={async (e) => {
              e.preventDefault()
              if (
                !busy &&
                choice &&
                note.trim() &&
                (await act('case', { id: item.id, action: choice, note: note.trim() }))
              ) {
                set('')
                pick('')
              }
            }}
          >
            {emergency && (
              <small>
                Approval records a decision only. Custody requires a separate confirmed transfer.
              </small>
            )}
            <label>
              Case action
              <select required value={choice} onChange={(e) => pick(e.target.value)}>
                <option value="" disabled>
                  Select action
                </option>
                {Object.entries(actions).map(([a, title]) => (
                  <option key={a} value={a}>
                    {title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Statement, reason or evidence reference
              <textarea
                required
                maxLength={450}
                rows={3}
                value={note}
                onChange={(e) => set(e.target.value)}
              />
            </label>
            <small className="muted">
              Text only. Do not include private links or personal details.
            </small>
            {['decision', 'approve', 'reject', 'recover', 'found'].includes(choice) && (
              <label>
                <input key={choice} type="checkbox" required /> I reviewed the available evidence.
              </label>
            )}
            <button className="btn" disabled={!choice || busy || !note.trim()}>
              {actions[choice] || 'Submit action'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

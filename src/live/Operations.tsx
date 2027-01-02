import { useEffect, useRef, useState } from 'react'
import { BookOpen, ClipboardCheck, FileSearch, Flag, Wrench } from 'lucide-react'
import { ActivityLog, CaseWorkspace, when } from './CaseWorkspace'
import { Maintenance } from './Maintenance'
import type { OpsProps, Snapshot } from './model'

const tools = {
  cases: ['Investigations', FileSearch],
  passport: ['Battery passport', BookOpen],
  repairs: ['Maintenance', Wrench],
  audit: ['Stock audit', ClipboardCheck],
  report: ['Report incident', Flag],
} as const
type Tool = keyof typeof tools
type Target = { view: Tool; serial?: string; id?: string }

function Audit({ data, busy, act }: OpsProps) {
  const [raw, write] = useState('')
  const serials = raw
    .toUpperCase()
    .split(/[\s,]+/)
    .filter(Boolean)
  const unique = [...new Set(serials)]
  const expected = data.packs.filter(
    (p) =>
      p.holder === data.me.station &&
      !['missing', 'repair', 'returning', 'retired'].includes(p.state),
  )
  const absent = expected.filter((p) => !unique.includes(p.serial))
  const extra = unique.filter((s) => !expected.some((p) => p.serial === s))
  const repeated = serials.length - unique.length
  return (
    <form
      className="grid gap-3"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!busy && (await act('audit', { serials: unique }))) write('')
      }}
    >
      <h3>Physical count · {data.me.station}</h3>
      <label>
        Enter serials found on the shelf, separated by spaces or lines
        <textarea rows={3} value={raw} maxLength={5000} onChange={(e) => write(e.target.value)} />
      </label>
      <p aria-live="polite">
        {unique.length} distinct · {repeated} duplicate scans ignored · {expected.length} listed at
        station
      </p>
      {unique.length > 0 && (
        <>
          <p>Not scanned · {absent.map((p) => p.serial).join(', ') || 'None'}</p>
          <p>Check manually · {extra.join(', ') || 'None'}</p>
        </>
      )}
      <small className="muted">
        Recheck labels before submitting. A mismatch requires investigation and does not establish
        loss.
      </small>
      <button className="btn justify-self-start" disabled={busy || !unique.length}>
        Submit inventory audit
      </button>
    </form>
  )
}
function Report({
  data,
  busy,
  act,
  serial,
  done,
}: OpsProps & { serial: string; done: () => void }) {
  const [category, choose] = useState('damage')
  const [note, write] = useState('')
  return (
    <form
      className="grid gap-3"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!busy && note.trim() && (await act('report', { serial, category, note: note.trim() })))
          done()
      }}
    >
      <label>
        Report type
        <select value={category} onChange={(e) => choose(e.target.value)}>
          <option value="damage">Damage</option>
          <option value="missing">Missing battery</option>
          {data.me.kind === 'station' && (
            <>
              <option value="emergency">Emergency request</option>
              <option value="mismatch">ID mismatch</option>
            </>
          )}
        </select>
      </label>
      {category === 'emergency' && (
        <p>
          Describe the exception, label check and witness reference for supervisor review. This
          request does not transfer custody.
        </p>
      )}
      <label>
        Describe the incident
        <textarea
          required
          rows={3}
          value={note}
          maxLength={450}
          onChange={(e) => write(e.target.value)}
          placeholder="What did you observe, where and when?"
        />
      </label>
      <small className="muted">
        Only record relevant observations. Avoid names, contact details and private links.
      </small>
      <button disabled={busy || !note.trim()} className="btn justify-self-start">
        Submit report
      </button>
    </form>
  )
}

function Passport({
  data,
  serial,
  go,
}: {
  data: Snapshot
  serial: string
  go: (target: Target) => void
}) {
  const pack = data.packs.find((p) => p.serial === serial)
  const history = data.receipts.filter((r) => r.serial === serial)
  const cases = data.incidents.filter((c) => c.serial === serial)
  const jobs = data.repairs.filter((r) => r.serial === serial)
  const station = data.stations.find((s) => s.code === pack?.station)
  const fields = [
    ['Recorded holder', pack?.holder],
    ['State', pack?.state],
    ['Associated station', station?.label ?? pack?.station],
    ['Last recorded condition', pack?.condition],
    ['Last confirmed transfer', history[0] && when(history[0].confirmed)],
    ['Last physical location', 'Unverified · no location feed'],
  ]
  return (
    <div className="grid gap-4 md:grid-cols-2 items-start">
      <div className="bg-teal-950 text-white p-5 rounded-2xl grid gap-3">
        <h3>{serial}</h3>
        <small>Serial reference · QR verification pending</small>
        <dl className="grid gap-2 text-sm">
          {fields.map(([title, value]) => (
            <div className="flex flex-wrap gap-2 justify-between" key={title}>
              <dt className="text-teal-100">{title}</dt>
              <dd>{value || 'Unknown'}</dd>
            </div>
          ))}
        </dl>
        {data.pending
          .filter((x) => x.serial === serial)
          .map((x) => (
            <p key={x.id}>
              Pending · {x.sender} → {x.receiver}
            </p>
          ))}
      </div>
      <div className="min-w-0 grid gap-3">
        <h3>Recent confirmed handovers</h3>
        {!history.length && <p className="muted">No visible receipts.</p>}
        {history.map((r) => (
          <details key={r.transfer_id}>
            <summary>
              {r.sender} → {r.receiver} · {when(r.confirmed)}
            </summary>
            <p>
              {r.condition} · {r.result}
            </p>
            <small>Receipt {r.transfer_id}</small>
          </details>
        ))}
        <h3>Reports and work orders</h3>
        {!cases.length && !jobs.length && <p className="muted">No visible records.</p>}
        {cases.map((c) => (
          <button
            key={c.id}
            className="btn secondary"
            onClick={() => go({ view: 'cases', id: c.id })}
          >
            {c.category} · {when(c.created)} · {c.status} ↗
          </button>
        ))}
        {jobs.map((j) => (
          <details key={j.id}>
            <summary>
              Maintenance · {j.status} · {when(j.created)}
            </summary>
            <ActivityLog data={data} id={j.id} />
          </details>
        ))}
      </div>
    </div>
  )
}

export function Operations(props: OpsProps) {
  const { data } = props
  const role = data.me.kind
  const [target, setTarget] = useState<Target>({ view: role === 'repair' ? 'repairs' : 'cases' })
  const box = useRef<HTMLElement>(null)
  const go = (target: Target) => {
    setTarget(target)
    box.current?.scrollIntoView({ block: 'start' })
  }
  useEffect(() => {
    function open(e: Event) {
      go((e as CustomEvent<Target>).detail)
    }
    window.addEventListener('trytrack:open', open)
    return () => window.removeEventListener('trytrack:open', open)
  }, [])
  const views: Tool[] =
    role === 'repair'
      ? ['repairs', 'passport']
      : role === 'driver'
        ? ['cases', 'report', 'passport']
        : role === 'station'
          ? ['cases', 'report', 'passport', 'repairs', 'audit']
          : ['cases', 'passport', 'repairs']
  const view = views.includes(target.view) ? target.view : views[0]
  const available =
    view === 'report'
      ? data.packs
          .filter((p) => p.holder === (role === 'driver' ? data.me.code : data.me.station))
          .map((p) => p.serial)
      : view === 'repairs'
        ? [
            ...data.repairs.map((r) => r.serial),
            ...data.packs.filter((p) => p.state === 'inspection').map((p) => p.serial),
          ]
        : [...data.packs, ...data.receipts, ...data.incidents, ...data.repairs].map((x) => x.serial)
  const options = [...new Set(available)]
  const serial = target.serial ?? options[0]
  const item = target.id
    ? data.incidents.find((c) => c.id === target.id)
    : target.serial
      ? data.incidents.find((c) => c.serial === target.serial)
      : (data.incidents.find((c) => c.status !== 'closed') ?? data.incidents[0])
  return (
    <section className="card grid gap-5 scroll-mt-5 [overflow-wrap:anywhere] grid-cols-1" ref={box}>
      <div className="flex flex-wrap gap-2">
        {views.map((v) => {
          const [text, Icon] = tools[v]
          return (
            <button
              className={'btn ' + (v === view ? '' : 'secondary')}
              key={v}
              aria-pressed={view === v}
              onClick={() => setTarget({ view: v })}
            >
              <Icon />
              {text}
            </button>
          )
        })}
      </div>
      {view === 'audit' ? (
        <Audit {...props} />
      ) : view === 'cases' ? (
        <>
          <h2>Investigation workspace</h2>
          {data.incidents.length > 0 && (
            <label>
              Case record
              <select
                value={item?.id ?? ''}
                onChange={(e) => setTarget({ view, id: e.target.value })}
              >
                {!item && (
                  <option disabled value="">
                    Select case
                  </option>
                )}
                {data.incidents.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.serial} · {c.category} · {c.status} · {when(c.created)} · {c.id.slice(0, 8)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {item ? (
            <CaseWorkspace
              key={item.id + item.status}
              {...props}
              item={item}
              passport={() => go({ view: 'passport', serial: item.serial })}
            />
          ) : (
            <p className="muted">No matching cases in your workspace.</p>
          )}
        </>
      ) : (
        <>
          {!!options.length && (
            <label>
              Battery serial
              <select
                value={options.includes(serial) ? serial : ''}
                onChange={(e) => setTarget({ view, serial: e.target.value })}
              >
                {!options.includes(serial) && (
                  <option value="" disabled>
                    Select a battery
                  </option>
                )}
                {options.map((id) => (
                  <option key={id}>{id}</option>
                ))}
              </select>
            </label>
          )}
          {!options.includes(serial) ? (
            <p className="muted">
              {view === 'repairs'
                ? 'No matching maintenance work.'
                : 'No matching battery available.'}
            </p>
          ) : view === 'report' ? (
            <Report
              key={serial}
              {...props}
              serial={serial}
              done={() => go({ view: 'cases', serial })}
            />
          ) : view === 'passport' ? (
            <Passport data={data} serial={serial} go={go} />
          ) : (
            <Maintenance key={serial} {...props} serial={serial} />
          )}
        </>
      )}
    </section>
  )
}

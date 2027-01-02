import { Queue } from '@/OperationsDesk'
import { Audit } from '@/Audit'
import { useState, useEffect } from 'react'
import { Link } from 'react-router'
import {
  ScanLine,
  ArrowDownLeft,
  ArrowUpRight,
  BatteryCharging,
  BatteryFull,
  ClipboardCheck,
  ArrowLeftRight,
  TriangleAlert,
  Search,
  CloudOff,
  ChevronRight,
  ChevronDown,
  Truck,
  Inbox,
  MapPin,
  ChevronUp,
  Trash2,
} from 'lucide-react'
import { useDemo, type Pack } from '@/demo'
import { active } from '@/seed'
import { Modal, Countdown } from '@/ui'
import { stationName, transfer } from './service'
import './operations.css'
export { Repair } from './Repair'

export function Station() {
  const { d, scan, update, enter, report } = useDemo()
  useEffect(() => {
    function find(e: KeyboardEvent) {
      if (
        e.key === '/' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !document.querySelector('dialog[open],input:focus,textarea:focus,select:focus')
      ) {
        e.preventDefault()
        document.querySelector<HTMLInputElement>('.ops-search input')?.focus()
      }
    }
    window.addEventListener('keydown', find)
    return () => window.removeEventListener('keydown', find)
  }, [])
  const [selected, select] = useState('')
  const [query, search] = useState('')
  const [filter, setFilter] = useState('All')
  const [offline, setOffline] = useState(false)
  const [expanded, expand] = useState(false)
  const packs = d.packs.filter((p) =>
    ['Inspection', 'Available', 'Charging', 'To repair', 'Returning', 'At repair'].includes(
      p.status,
    ),
  )
  const byStatus = (status: string) =>
    packs.filter((p) => p.status === status && !isReserved(p)).length
  const pending = d.pending
  const recipient = active(d)
  const current = packs.find((p) => p.id === selected)
  const isReserved = (p: Pack) => p.id === pending?.pack || d.drafts.includes(p.id)
  const matches = packs.filter(
    (p) =>
      (filter === 'All' || (isReserved(p) ? 'Pending' : p.status) === filter) &&
      [p.id, p.holder, p.location].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  )
  const issues = d.cases.filter((c) => !c.decision || c.appeal)
  const changeFilter = (next: string) => {
    setFilter(next)
    expand(false)
  }
  function move(pack: Pack, draft = false) {
    if (pending?.pack === pack.id || (!draft && isReserved(pack))) return
    const next = transfer(pack, 'station')
    if (next === pack) return
    if (offline) {
      update({ drafts: [...d.drafts, pack.id] }, 'Draft saved. Custody unchanged.')
    } else {
      update(
        {
          drafts: d.drafts.filter((id) => id !== pack.id),
          packs: d.packs.map((p) => (p.id === pack.id ? next : p)),
        },
        pack.id + ' · ' + next.notes.at(-1),
      )
    }
    select('')
  }
  const metrics = [
    {
      label: d.hi ? 'उपलब्ध' : 'Available',
      count: byStatus('Available'),
      Icon: BatteryFull,
    },
    {
      label: d.hi ? 'चार्जिंग' : 'Charging',
      count: byStatus('Charging'),
      Icon: BatteryCharging,
    },
    {
      label: d.hi ? 'जाँच हेतु' : 'Inspection',
      count: byStatus('Inspection'),
      Icon: ClipboardCheck,
    },
    {
      label: d.hi ? 'लंबित ट्रांसफ़र' : 'Pending transfers',
      count: byStatus('To repair') + byStatus('Returning') + Number(!!pending) + d.drafts.length,
      Icon: Truck,
    },
    {
      label: d.hi ? 'आज के स्वैप' : 'Swaps today',
      count: d.receipts.filter((r) => r.kind === 'Issue').length,
      Icon: ArrowLeftRight,
    },
  ]
  return (
    <div className="ops">
      <div className="ops-header">
        <div>
          <div className="eyebrow flex gap-2 items-center">
            <MapPin size={15} />
            {d.hi ? 'स्टेशन संचालक' : 'Station operator'}{' '}
            <span className="ops-online">{d.hi ? 'खुला' : 'Open'}</span>
          </div>
          <h1>{stationName}</h1>
        </div>
        <div className="ops-controls">
          <button
            className="btn secondary"
            disabled={!!pending || !byStatus('Available')}
            onClick={() => scan('Issue')}
          >
            <ArrowUpRight />
            {d.hi ? 'बैटरी दें' : 'Issue battery'}
          </button>
          <button
            className="btn secondary"
            disabled={!!pending || !recipient}
            onClick={() => scan('Return', recipient?.id)}
          >
            <ArrowDownLeft />
            {d.hi ? 'बैटरी लें' : 'Receive battery'}
          </button>
          <button className="btn" onClick={() => scan()}>
            <ScanLine />
            {d.hi ? 'स्कैन करें' : 'Scan battery'}
          </button>
        </div>
      </div>
      <div className="card ops-stats">
        {metrics.map(({ Icon, label, count }) => (
          <div key={label}>
            <span className="ops-icon">
              <Icon size={19} />
            </span>
            <div>
              <b>{count}</b>
              <span className="muted">{label}</span>
            </div>
          </div>
        ))}
      </div>
      <Queue />{' '}
      {pending && (
        <div className="card ops-header ops-pending">
          <div>
            <b>
              {pending.kind} · {pending.pack}
              <Countdown expires={pending.expires} />
            </b>
            <p>Waiting for {pending.by === 'driver' ? 'your' : 'driver'} confirmation</p>
          </div>
          <button
            className="btn"
            onClick={() =>
              pending.by === 'driver' ? scan(pending.kind, pending.pack) : enter('driver')
            }
          >
            {pending.by === 'driver' ? 'Review handover' : 'Switch to driver'}
            <ChevronRight />
          </button>
        </div>
      )}
      <div className="ops-grid">
        <section className="card">
          <div className="ops-heading">
            <h2>{d.hi ? 'बैटरी सूची' : 'Battery inventory'}</h2>
            <span className="muted">{matches.length} packs</span>
          </div>
          <Audit />
          <details className="my-3">
            <summary className="cursor-pointer font-bold">Station rack · simulated slots</summary>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 my-2">
              {d.packs
                .filter((p) => p.location === stationName && p.holder === stationName)
                .map((p, i) => (
                  <Link
                    className="rounded-xl p-3 border border-slate-200"
                    key={p.id}
                    to={'/passport/' + p.id}
                  >
                    <small className="muted">Slot {i + 1}</small>
                    <strong className="block">{p.id}</strong>
                    {p.status}
                  </Link>
                ))}
            </div>
          </details>
          <div className="ops-tools">
            <label className="ops-search">
              <Search size={17} />
              <input
                type="search"
                aria-label="Search battery inventory"
                value={query}
                placeholder={d.hi ? 'आईडी या स्थान' : 'ID or location · press /'}
                onChange={(e) => {
                  search(e.target.value)
                  expand(false)
                }}
              />
            </label>
            <select
              aria-label="Inventory status"
              value={filter}
              onChange={(e) => changeFilter(e.target.value)}
            >
              {[
                'All',
                'Pending',
                'Available',
                'Charging',
                'Inspection',
                'To repair',
                'At repair',
                'Returning',
              ].map((s) => (
                <option value={s} key={s}>
                  {s === 'All' ? 'All states' : s}
                </option>
              ))}
            </select>
          </div>
          <div className="ops-stock ops-labels">
            <span>Battery</span>
            <span>Custodian</span>
            <span>Status</span>
          </div>
          {matches.slice(0, expanded ? undefined : 6).map((p) => (
            <button key={p.id} className="ops-stock" onClick={() => select(p.id)}>
              <b>{p.id}</b>
              <span className="muted">{p.holder}</span>
              <span className="ops-status" data-status={p.status}>
                {isReserved(p) ? 'Pending' : p.status}
              </span>
              <ChevronRight size={16} />
            </button>
          ))}
          {!matches.length && (
            <div className="ops-empty">
              <Inbox />
              No batteries match.
              <button
                className="btn secondary"
                onClick={() => {
                  search('')
                  changeFilter('All')
                }}
              >
                {d.hi ? 'फ़िल्टर हटाएँ' : 'Clear filters'}
              </button>
            </div>
          )}
          {matches.length > 6 && (
            <button className="ops-more" onClick={() => expand(!expanded)}>
              {expanded ? (
                <>
                  Show fewer <ChevronUp />
                </>
              ) : (
                <>
                  View all {matches.length} packs <ChevronDown />
                </>
              )}
            </button>
          )}
        </section>
        <aside className="ops-stack">
          <section className="card">
            <div className="ops-heading">
              <h2>{d.hi ? 'ध्यान दें' : 'Needs attention'}</h2>
              <TriangleAlert color="#bd6500" size={19} />
            </div>
            {packs
              .filter((p) => p.status === 'Returning' && !isReserved(p))
              .map((p) => (
                <button key={p.id} className="ops-row" onClick={() => select(p.id)}>
                  {p.id} · Confirm receipt
                  <ChevronRight />
                </button>
              ))}
            {issues.slice(0, 3).map((c) => (
              <Link key={c.id} className="ops-row" to={'/review/' + c.id}>
                <span>
                  <b>
                    {c.pack} · {c.type}
                  </b>
                  <small>Case {c.id}</small>
                </span>
                <ChevronRight />
              </Link>
            ))}
            {!issues.length && !byStatus('Returning') && (
              <p className="muted">No outstanding issues.</p>
            )}
          </section>
          <section className="card">
            <h2>{d.hi ? 'हाल के लेनदेन' : 'Recent handovers'}</h2>
            {d.receipts.slice(0, 4).map((r) => (
              <details key={r.id}>
                <summary className="ops-row">
                  <span>
                    <b>{r.pack}</b> · {r.kind}
                  </span>
                  <span className="muted">{r.time}</span>
                </summary>
                <p className="muted">
                  {r.id} · {r.condition}
                </p>
              </details>
            ))}
          </section>
          <section className="card">
            <div className="ops-heading">
              <h2>Offline queue ({d.drafts.length})</h2>
              <CloudOff size={19} />
            </div>
            <label className="ops-check">
              <input
                type="checkbox"
                checked={offline}
                onChange={(e) => setOffline(e.target.checked)}
              />
              Simulate offline repair transfers
            </label>
            <p className="muted">Drafts stay in this demo. Switch the simulation off to submit.</p>
            {d.drafts.map((id) => {
              const p = packs.find((p) => p.id === id)
              return (
                <div key={id} className="ops-row">
                  <b>{id}</b>
                  <button
                    className="btn secondary"
                    disabled={offline || !p || pending?.pack === id}
                    onClick={() => p && move(p, true)}
                  >
                    Submit
                  </button>
                  <button
                    className="ops-discard"
                    aria-label={'Discard draft ' + id}
                    onClick={() =>
                      update({ drafts: d.drafts.filter((v) => v !== id) }, 'Draft removed')
                    }
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )
            })}
          </section>
        </aside>
      </div>
      {current && (
        <Modal title={'Battery ' + current.id} onClose={() => select('')}>
          <div className="ops ops-stack">
            <span className="ops-status" data-status={current.status}>
              {current.status}
            </span>
            <p>Last location · {current.location}</p>
            {current.notes.length > 0 && <p className="muted">{current.notes.at(-1)}</p>}
            {current.status === 'Inspection' && (
              <p>
                {d.cases.find((c) => c.pack === current.id && c.type === 'Damage')?.description}
              </p>
            )}
            <Link to={'/passport/' + current.id} className="btn secondary">
              {d.hi ? 'बैटरी पासपोर्ट' : 'Battery passport'} <ChevronRight />
            </Link>
            {current.id === 'B-1042' ? (
              <Link className="btn" to="/review/024">
                Review disputed transfer
              </Link>
            ) : current.holder === 'Rahul' ? (
              <>
                <p>
                  Receive this battery from the driver before transferring it to the repair centre.
                </p>
                <button
                  className="btn"
                  disabled={!!pending}
                  onClick={() => {
                    select('')
                    scan('Return', current.id)
                  }}
                >
                  Receive battery
                </button>
              </>
            ) : isReserved(current) ? (
              <p>Transfer pending. Check the queue.</p>
            ) : (
              <>
                {current.status === 'Available' && (
                  <button
                    className="btn"
                    disabled={!!pending}
                    onClick={() => {
                      select('')
                      scan('Issue', current.id)
                    }}
                  >
                    {d.hi ? 'बैटरी दें' : 'Issue battery'}
                  </button>
                )}
                {['Inspection', 'Returning'].includes(current.status) && (
                  <button className="btn" onClick={() => move(current)}>
                    {offline
                      ? 'Save transfer draft'
                      : current.status === 'Inspection'
                        ? 'Send to repair centre'
                        : 'Confirm receipt from repair'}
                  </button>
                )}
                {['Available', 'Charging', 'Inspection'].includes(current.status) && (
                  <button
                    className="btn secondary"
                    onClick={() => {
                      select('')
                      report(current.id)
                    }}
                  >
                    {d.hi ? 'स्थिति दर्ज करें' : 'Report condition'}
                  </button>
                )}
                {['To repair', 'At repair'].includes(current.status) && (
                  <button className="btn" onClick={() => enter('repair')}>
                    {d.hi ? 'तकनीशियन का पेज' : 'Switch to technician'}
                  </button>
                )}
              </>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}

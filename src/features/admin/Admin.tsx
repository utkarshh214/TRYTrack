import { Queue, Sites } from '@/OperationsDesk'
import { useState } from 'react'
import { Link } from 'react-router'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from 'recharts'
import { ArrowUpRight, FlaskConical, ArrowRight } from 'lucide-react'
import { useDemo } from '@/demo'
import { Modal } from '@/ui'
import { unresolved } from '@/Lists'
export default function Admin() {
  const { d, enter } = useDemo()
  const [days, set] = useState(7),
    [kind, choose] = useState(''),
    [sim, open] = useState(false)
  const cases = d.cases.filter(
    (c) => Date.parse(c.date + ' 00:00 UTC') > Date.UTC(2027, 0, 1 - days),
  )
  const chart = ['Damage', 'Missing', 'Transport', 'Mismatch'].map((type) => ({
    type,
    count: cases.filter((c) => c.type === type).length,
  }))
  const timed = cases.filter((c) => c.minutes !== undefined)
  const shown = cases.filter((c) => !kind || c.type === kind)
  const count = (s: string) => d.packs.filter((p) => p.status === s).length
  const metrics: [string, number, string][] = [
    ['Total batteries', d.packs.length, '/inventory'],
    ['In circulation', count('In use'), '/inventory?status=In%20use'],
    ['Available', count('Available'), '/inventory?status=Available'],
    ['Overdue', count('Overdue'), '/inventory?status=Overdue'],
    ['Missing', count('Missing'), '/inventory?status=Missing'],
    ['Open cases', d.cases.filter(unresolved).length, '/cases'],
  ]
  return (
    <div className="grid gap-5">
      <div className="flex justify-between items-center gap-4 flex-wrap">
        <h1>{d.hi ? 'नेटवर्क अवलोकन' : 'Network overview'}</h1>
        <button className="btn secondary" onClick={() => open(true)}>
          <FlaskConical />
          Simulation centre
        </button>
      </div>
      <Queue />{' '}
      <Link to="/review/024" className="spot">
        <div>
          <small>CASE 024 · B-1042</small>
          <h2 className="mt-2">
            {d.cases.find((c) => c.id === '024')?.decision
              ? 'Review the driver decision'
              : 'Who received the battery after 13:30?'}
          </h2>
        </div>
        <span className="btn secondary">
          View case <ArrowRight />
        </span>
      </Link>
      <div className="metrics">
        {metrics.map(([label, value, url]) => (
          <Link key={label} className="card" to={url}>
            <div className="flex justify-between text-sm muted gap-1">
              {label}
              <ArrowUpRight />
            </div>
            <h2 className="mt-2 text-3xl">{value}</h2>
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap justify-between items-center gap-2">
        <h2>Incident analysis</h2>
        <label>
          Through 1 Jan 2027{' '}
          <select
            style={{ width: 'auto' }}
            value={days}
            onChange={(e) => {
              set(+e.target.value)
              choose('')
            }}
          >
            {[1, 7, 30].map((n) => (
              <option key={n} value={n}>
                Last {n} {n === 1 ? 'day' : 'days'}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="admin-grid">
        <section className="card">
          <h3>Reports by type</h3>
          <div className="my-3" style={{ height: 188 }}>
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={chart} layout="vertical" margin={{ right: 22 }}>
                <XAxis type="number" hide />
                <YAxis
                  dataKey="type"
                  type="category"
                  width={79}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: 'var(--muted)', fontSize: 12 }}
                />
                <Tooltip
                  contentStyle={{ background: 'var(--paper)', color: 'var(--ink)' }}
                  cursor={{ fill: '#eff8f8' }}
                />
                <Bar
                  dataKey="count"
                  radius={6}
                  barSize={21}
                  label={{ position: 'right', fontSize: 13 }}
                  isAnimationActive={!window.matchMedia('(prefers-reduced-motion: reduce)').matches}
                  animationDuration={340}
                  onClick={(_, i) => choose(chart[i].type)}
                >
                  {chart.map((e, i) => (
                    <Cell key={e.type} fill={['#088775', '#4675c8', '#77c4bd', '#e8a340'][i]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-sm muted mb-1">
            {cases.filter((c) => c.type === 'Damage').length} damage reports
          </p>
          <p className="text-sm muted">
            {cases.filter((c) => !unresolved(c)).length} closed ·{' '}
            {cases.filter((c) => c.type === 'Missing' && c.decision.startsWith('Recovered')).length}{' '}
            recorded recoveries
          </p>
          <p className="text-sm muted mt-2">
            Avg. preparation{' '}
            {timed.length
              ? (timed.reduce((a, b) => a + b.minutes!, 0) / timed.length).toFixed(1) + ' min'
              : '—'}{' '}
            · {timed.length} timed samples
          </p>
        </section>
        <section className="card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3>Case queue</h3>
            <select
              aria-label="Incident type"
              style={{ width: 'auto' }}
              value={kind}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">All types</option>
              {chart.map((c) => (
                <option key={c.type}>{c.type}</option>
              ))}
            </select>
          </div>
          {shown.map((c) => (
            <Link
              className="flex justify-between items-center py-3 border-b border-slate-100 text-sm"
              key={c.id}
              to={'/review/' + c.id}
            >
              <div>
                <b>
                  #{c.id} · {c.type}
                </b>
                <p className="muted text-xs">
                  {c.pack} · {c.date}
                </p>
              </div>
              {unresolved(c) ? 'Open' : 'Closed'}
              <ArrowUpRight />
            </Link>
          ))}
          {!shown.length && <p>No cases in this range.</p>}
        </section>
      </div>
      <section className="card">
        <h3>Station workload</h3>
        <p className="muted text-sm mt-1">Snapshot by last recorded location</p>
        {[...new Set(d.packs.map((b) => b.location))].map((s) => (
          <div
            className="flex flex-wrap justify-between py-3 border-b border-slate-100 gap-2"
            key={s}
          >
            <b>{s}</b>
            <span>
              {d.packs.filter((b) => b.location === s).length} packs ·{' '}
              {d.packs.filter((b) => b.location === s && b.status === 'Inspection').length} for
              inspection
            </span>
          </div>
        ))}
      </section>
      <Sites />{' '}
      {sim && (
        <Modal title="Simulation centre" onClose={() => open(false)}>
          <div className="grid gap-3">
            <p>Try a scenario with shared sample records. Reset from your profile to start over.</p>
            <Link to="/inventory?audit=1" className="btn secondary">
              Audit station inventory
            </Link>
            <Link to="/review/023" className="btn secondary">
              Recover a missing battery
            </Link>
            <Link to="/review/024" className="btn">
              Replay the disputed handover
            </Link>
            <button className="btn secondary" onClick={() => enter('driver')}>
              Start a driver return
            </button>
            <button className="btn secondary" onClick={() => enter('station')}>
              Emergency return or custody check
            </button>
            <button className="btn secondary" onClick={() => enter('repair')}>
              Inspect a repair transfer
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

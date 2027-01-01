import { Audit } from './Audit'
import { Link, useSearchParams } from 'react-router'
import { useState } from 'react'
import { useDemo, type Demo, type Case } from './demo'
import { Badge } from './components/ui/badge'
export const unresolved = (c: Case) => !c.decision || !!c.appeal
function mine(d: Demo, id: string) {
  return d.role !== 'driver' || d.receipts.some((r) => r.pack === id)
}
function records(d: Demo) {
  return d.cases
    .filter(
      (c) =>
        (c.reportedBy === 'driver' || mine(d, c.pack)) &&
        (d.role !== 'driver' || c.type !== 'Transport'),
    )
    .map((c) => ({
      url: '/review/' + c.id,
      title: '#' + c.id + ' · ' + c.type + ' · ' + c.pack,
      detail: c.description,
      tag: c.appeal ? 'Appealed' : unresolved(c) ? 'Open' : 'Closed',
    }))
}
function packs(d: Demo) {
  return d.packs
    .filter((b) => mine(d, b.id))
    .map((b) => ({
      url: '/passport/' + b.id,
      title: b.id,
      detail: b.holder + ' · ' + b.location,
      tag: b.status,
    }))
}
export function Results({ mode, close }: { mode?: 'cases' | 'inventory'; close?: () => void }) {
  const { d } = useDemo(),
    [params] = useSearchParams()
  const [q, set] = useState(''),
    [filter, choose] = useState(mode ? params.get('status') || '' : '')
  const all =
    mode === 'cases' ? records(d) : mode === 'inventory' ? packs(d) : [...records(d), ...packs(d)]
  const shown = all.filter(
    (r) =>
      (!filter || filter === r.tag) &&
      (r.title + ' ' + r.detail + ' ' + r.tag).toLowerCase().includes(q.trim().toLowerCase()),
  )
  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex gap-3 flex-wrap">
        <input
          className="flex-[2_1_185px]"
          aria-label="Search records"
          placeholder="Search by ID, name or type"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
        <select
          aria-label="Filter status"
          className="flex-[1_1_120px]"
          value={filter}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">All statuses</option>
          {Array.from(new Set(all.map((r) => r.tag))).map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      <div className="min-w-0 divide-y divide-slate-100">
        {shown.map((r) => (
          <Link
            key={r.url}
            className="flex items-center justify-between gap-3 py-4 hover:text-teal-800"
            to={r.url}
            onClick={close}
          >
            <div className="min-w-0">
              <b>{r.title}</b>
              <p className="text-sm muted truncate">{r.detail}</p>
            </div>
            <Badge
              className="shrink-0"
              tone={
                ['Open', 'Appealed', 'Missing', 'Inspection', 'Overdue'].includes(r.tag)
                  ? 'amber'
                  : 'green'
              }
            >
              {r.tag}
            </Badge>
          </Link>
        ))}
        {!shown.length && <p className="p-5">No matches. Try another ID or status.</p>}
      </div>
    </div>
  )
}
export function Cases() {
  return (
    <div className="card">
      <h1 className="mb-6">Cases</h1>
      <Results mode="cases" />
    </div>
  )
}
export function Inventory() {
  const { d } = useDemo()
  const [params] = useSearchParams()
  return (
    <div className="card">
      <h1 className="mb-6">Battery inventory</h1>
      {(d.role === 'admin' || d.role === 'station') && <Audit start={params.has('audit')} />}
      <Results mode="inventory" />
    </div>
  )
}

import { useState } from 'react'
import { UserRoundCog } from 'lucide-react'
import { Modal } from '../ui'
import type { OpsProps, Person, Role } from './model'
import { Pages } from './Inventory'

export const roles = {
  driver: 'Driver',
  station: 'Station operator',
  admin: 'Administrator',
  repair: 'Repair technician',
}

export function Profile({ data, act, busy, close }: OpsProps & { close: () => void }) {
  const [name, edit] = useState(data.me.label)
  return (
    <Modal title="My profile" onClose={close}>
      <form
        className="grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault()
          await act('profile', { label: name.trim() })
          close()
        }}
      >
        <p>
          {data.me.code} · {roles[data.me.kind]} · {data.me.status}
        </p>
        <label>
          Display name
          <input
            required
            value={name}
            minLength={2}
            maxLength={60}
            onChange={(e) => edit(e.target.value)}
          />
        </label>
        <button className="btn" disabled={busy || name.trim().length < 2}>
          Save name
        </button>
      </form>
    </Modal>
  )
}

function Edit({
  data,
  act,
  busy,
  person,
  close,
}: OpsProps & { person: Person; close: () => void }) {
  const [kind, role] = useState<Role>(person.kind || 'driver')
  const [status, set] = useState<Person['status']>(
    person.status === 'pending' ? 'active' : person.status,
  )
  const [station, choose] = useState(person.station || '')
  const assigned = kind === 'station' || kind === 'repair'
  return (
    <Modal title="Review access" onClose={close}>
      <form
        className="grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault()
          await act('manage', {
            code: person.code,
            kind,
            station: assigned && station ? station : null,
            status,
          })
          close()
        }}
      >
        <div>
          <strong>{person.label}</strong>
          <p>
            Account {person.code} · {person.status}
          </p>
        </div>
        <label>
          Role
          <select value={kind} onChange={(e) => role(e.target.value as Role)}>
            {Object.entries(roles).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Access status
          <select value={status} onChange={(e) => set(e.target.value as Person['status'])}>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
            <option value="rejected">Rejected</option>
          </select>
        </label>
        {assigned && (
          <label>
            Station
            <select
              required={status === 'active'}
              value={station}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">Select a station</option>
              {data.stations.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.label} · {s.code}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          <input type="checkbox" required /> I verified this account and its intended access.
        </label>
        <button className="btn" disabled={busy}>
          Save access
        </button>
      </form>
    </Modal>
  )
}

export function Access(props: OpsProps) {
  const { data } = props
  const [query, search] = useState(''),
    [page, go] = useState(0),
    [target, pick] = useState('')
  const list = data.people.filter((p) =>
    [p.label, p.code, p.kind, p.station, p.status]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  )
  const selected = data.people.find((p) => p.code === target)
  const current = Math.max(0, Math.min(page, Math.ceil(list.length / 6) - 1))
  return (
    <section className="card grid gap-4 scroll-mt-5" id="pilot-people">
      <h2 className="flex gap-2 items-center">
        <UserRoundCog />
        People & access
      </h2>
      <input
        type="search"
        aria-label="Search accounts"
        placeholder="Name, ID, station, role or status"
        value={query}
        onChange={(e) => {
          search(e.target.value)
          go(0)
        }}
      />
      {!list.length && <p>No matching accounts.</p>}
      {list.slice(current * 6, current * 6 + 6).map((p) => (
        <div
          key={p.code}
          className="flex justify-between flex-wrap items-center gap-3 border-t border-slate-200 pt-3"
        >
          <div>
            <strong>
              {p.label} · {p.code}
            </strong>
            <p className="text-sm muted">
              {roles[p.kind] || 'Unassigned'} {p.station} · {p.status}
            </p>
          </div>
          {p.code !== data.me.code && (
            <button className="btn secondary" onClick={() => pick(p.code)}>
              Manage {p.code}
            </button>
          )}
        </div>
      ))}
      <Pages count={list.length} page={current} go={go} />
      {selected && (
        <Edit
          {...props}
          key={selected.code + selected.kind + selected.station + selected.status}
          person={selected}
          close={() => pick('')}
        />
      )}
    </section>
  )
}

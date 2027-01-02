import { useState } from 'react'
import type { OpsProps, Repair, Role } from './model'
import { ActivityLog, when } from './CaseWorkspace'

type Step = [Role, string, string]
const steps: Partial<Record<Repair['status'], Step>> = {
  sent: ['repair', 'receive', 'Confirm receipt'],
  received: ['repair', 'request_return', 'Request return'],
  requested: ['admin', 'approve_return', 'Approve return'],
  approved: ['station', 'accept_return', 'Accept returned pack'],
}
export function Maintenance({ data, busy, act, serial }: { serial: string } & OpsProps) {
  const { me } = data
  const [note, write] = useState(''),
    [classification, set] = useState('')
  const pack = data.packs.find((p) => p.serial === serial)
  const jobs = data.repairs.filter((r) => r.serial === serial)
  const current = jobs.find((r) => r.status !== 'completed')
  const step: Step | undefined = current
    ? steps[current.status]
    : pack?.state === 'inspection'
      ? ['station', 'send', 'Send for repair']
      : undefined
  const inspecting = current?.status === 'received' && me.kind === 'repair'
  async function submit(action: string) {
    if (
      !busy &&
      note.trim() &&
      (await act('repair', {
        serial,
        action,
        note: classification ? classification + ' · ' + note.trim() : note.trim(),
      }))
    ) {
      write('')
      set('')
    }
  }
  return (
    <div className="grid gap-4 min-w-0">
      <h3>
        {serial} · {current?.status ?? pack?.state ?? 'Record'}
      </h3>
      {step && step[0] === me.kind && (
        <div className="grid gap-3 min-w-0">
          {inspecting && (
            <label>
              Classification
              <select value={classification} onChange={(e) => set(e.target.value)}>
                <option value="">Choose classification</option>
                <option>Casing damage</option>
                <option>Connector damage</option>
                <option>No visible damage</option>
                <option>Other inspection finding</option>
              </select>
            </label>
          )}
          <label>
            Inspection note or handover reason
            <textarea
              rows={2}
              maxLength={400}
              value={note}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          {inspecting && (
            <button
              className="btn"
              disabled={!classification || !note.trim() || busy}
              onClick={() => submit('inspect')}
            >
              Save inspection note
            </button>
          )}
          {inspecting && (
            <small>
              Save an inspection before requesting return. Station acceptance requires administrator
              approval.
            </small>
          )}
          <button
            className="btn secondary"
            disabled={busy || !note.trim()}
            onClick={() => submit(step[1])}
          >
            {step[2]}
          </button>
        </div>
      )}
      {!jobs.length && <p className="muted">No visible maintenance orders.</p>}
      {jobs.map((r) => (
        <article className="grid gap-3" key={r.id}>
          <strong>
            {r.station} · {r.status} · {when(r.created)}
          </strong>
          <ActivityLog data={data} id={r.id} />
        </article>
      ))}
    </div>
  )
}

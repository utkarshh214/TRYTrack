import { useState } from 'react'
import { Link } from 'react-router'
import { ScanLine } from 'lucide-react'
import { station } from './seed'
import { useDemo } from './demo'
import { Modal } from './ui'

export function Audit({ start = false }: { start?: boolean }) {
  const { d, update } = useDemo()
  const [open, set] = useState(start)
  const [ids, scan] = useState<string[]>([])
  const [entry, type] = useState('')
  const [note, say] = useState('')
  const [review, finish] = useState(false)
  const expected = d.packs
    .filter((p) => p.holder === station && p.location === station)
    .map((p) => p.id)
  const missing = expected.filter((id) => !ids.includes(id))
  const extra = ids.filter((id) => !expected.includes(id))
  function add(value: string) {
    const id = value.trim().toUpperCase()
    if (!d.packs.some((p) => p.id === id)) return say('Unknown ID. Check the label and retry.')
    if (ids.includes(id)) return say('Duplicate ignored · ' + id)
    scan([...ids, id])
    type('')
    say(id + (expected.includes(id) ? ' recorded' : ' is unexpected here. Verify the location.'))
  }
  function reset() {
    scan([])
    finish(false)
    type('')
    say('')
  }
  return (
    <>
      <button
        className="btn secondary my-2"
        onClick={() => {
          reset()
          set(true)
        }}
      >
        <ScanLine size={17} />
        Inventory audit
      </button>
      {open && (
        <Modal title="Inventory audit" onClose={() => set(false)}>
          <div className="grid gap-4">
            <small>SIMULATION · {station} · Match holder and location</small>
            <div className="rounded-2xl bg-teal-950 text-white p-4">
              <strong className="text-2xl">
                {expected.length - missing.length} / {expected.length}
              </strong>{' '}
              matched
              <progress
                className="w-full accent-teal-400"
                aria-label="Expected packs matched"
                value={expected.length - missing.length}
                max={expected.length || 1}
              />
              <div>
                {missing.length} unscanned · {extra.length} unexpected
              </div>
            </div>
            {!review ? (
              <>
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault()
                    add(entry)
                  }}
                >
                  <input
                    className="min-w-0 flex-1"
                    aria-label="Audit ID"
                    placeholder="B-1200"
                    value={entry}
                    onChange={(e) => type(e.target.value)}
                  />
                  <button className="btn">Add ID</button>
                </form>
                <div role="status">{note || 'Enter an ID or tap a pack to simulate a scan.'}</div>
                <div className="flex flex-wrap gap-2">
                  {expected.map((id) => (
                    <button
                      key={id}
                      className={'btn ' + (ids.includes(id) ? '' : 'secondary')}
                      onClick={() => add(id)}
                    >
                      {ids.includes(id) ? '✓ ' : ''}
                      {id}
                    </button>
                  ))}
                </div>
                <button
                  className="btn secondary"
                  disabled={ids.length > 0 || !expected.length}
                  onClick={() => {
                    scan(expected.slice(1))
                    say('Demo batch loaded. One pack remains unscanned.')
                  }}
                >
                  Simulate one missing scan
                </button>
                <button className="btn" disabled={!ids.length} onClick={() => finish(true)}>
                  Review count
                </button>
              </>
            ) : (
              <>
                <p>
                  Recheck the shelf before opening a case. A scan gap alone cannot establish loss or
                  fault.
                </p>
                {missing.length + extra.length === 0 && (
                  <strong>All expected packs matched.</strong>
                )}
                {[...missing, ...extra].map((id) => {
                  const p = d.packs.find((x) => x.id === id)!
                  const existing = d.cases.find((c) => c.pack === id && (!c.decision || c.appeal))
                  const reason = extra.includes(id) ? 'Unexpected scan' : 'Unscanned pack'
                  return (
                    <div key={id} className="grid gap-2 border-t pt-3">
                      <strong>
                        {id} · {reason}
                      </strong>
                      <small>Recorded holder · {p.holder}</small>
                      {existing ? (
                        <Link className="btn secondary" to={'/review/' + existing.id}>
                          View case {existing.id}
                        </Link>
                      ) : (
                        <button
                          className="btn"
                          onClick={() =>
                            update(
                              {
                                cases: [
                                  {
                                    id: 'A' + (d.cases.length + 1),
                                    type: 'Mismatch',
                                    pack: id,
                                    date: '01 Jan 2027',
                                    reportedBy: d.role,
                                    description:
                                      reason +
                                      ' during inventory audit at ' +
                                      station +
                                      '. Verify physical stock and handover receipts.',
                                    request: '',
                                    response: '',
                                    appeal: '',
                                    decision: '',
                                  },
                                  ...d.cases,
                                ],
                              },
                              'Audit case opened · ' + id,
                            )
                          }
                        >
                          Open discrepancy case
                        </button>
                      )}
                    </div>
                  )
                })}
                <button className="btn secondary" onClick={() => finish(false)}>
                  Continue scanning
                </button>
                <button className="btn" onClick={() => set(false)}>
                  Finish audit
                </button>
              </>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}

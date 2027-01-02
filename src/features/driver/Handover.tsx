import { conflict } from '@/workflows'
import { useState } from 'react'
import { ScanLine, CircleCheck } from 'lucide-react'
import { useDemo, type Receipt, type Case } from '@/demo'
import { active, approve, incident, station, validate } from '@/seed'
import { Modal, Countdown } from '@/ui'

export function Handover({
  kind,
  pack,
  close,
}: {
  kind?: Receipt['kind']
  pack?: string
  close: () => void
}) {
  const { d, update, enter } = useDemo(),
    pending = d.pending
  const target = pending?.kind ?? kind ?? (active(d) ? 'Return' : 'Issue')
  const other = d.role === 'driver' ? 'station' : 'driver'
  const [id, set] = useState(
    pending?.pack ??
      pack ??
      (target === 'Return' ? active(d)?.id : d.packs.find((p) => p.status === 'Available')?.id) ??
      '',
  )
  const flagged = target === 'Return' && active(d)?.status === 'Inspection'
  const [condition, change] = useState(
    flagged ? 'Visible mark • inspection needed' : 'No visible marks',
  )
  const [stage, go] = useState<'scan' | 'check' | 'wait' | 'done'>(
    pending ? (pending.by === d.role ? 'wait' : 'check') : 'scan',
  )
  const error = validate(d, target, id)
  function submit() {
    if (!pending) {
      update(
        {
          pending: { expires: Date.now() + 120000, kind: target, pack: id, condition, by: d.role },
        },
        'Handover awaiting confirmation',
      )
      go('wait')
    } else {
      const patch = approve(d)
      if (patch) {
        update(patch, 'Both parties confirmed')
        go('done')
      }
    }
  }
  return (
    <Modal title={stage === 'done' ? 'Receipt' : target + ' battery'} onClose={close}>
      <div className="grid gap-4">
        {stage === 'scan' && (
          <>
            <div className="scanbox">
              <ScanLine size={90} />
              <strong>Simulated QR scan</strong>
              <small>Camera access is off</small>
            </div>
            <label>
              Battery ID
              <input value={id} onChange={(e) => set(e.target.value.trim().toUpperCase())} />
            </label>
            <button
              className="btn"
              disabled={!id}
              onClick={() => {
                if (error.startsWith('Custody locked'))
                  update(conflict(d, id), 'Issue blocked · verification queued')
                go('check')
              }}
            >
              Check battery ID
            </button>
          </>
        )}
        {stage === 'check' && error && (
          <>
            <p role="alert">{error}</p>
            {error.startsWith('Custody locked') && (
              <small>Verification requested. No transfer was made.</small>
            )}
            <button className="btn secondary" onClick={() => go('scan')}>
              Scan again
            </button>
            {error.includes('mismatch') && (
              <button
                className="btn"
                onClick={() => {
                  update(
                    {
                      cases: [incident(d, id, 'Mismatch', error + ' Presented ' + id), ...d.cases],
                    },
                    'Mismatch recorded • Custody unchanged',
                  )
                  close()
                }}
              >
                Log mismatch
              </button>
            )}
          </>
        )}
        {stage === 'check' && !error && (
          <>
            <strong className="text-xl">{id} • ID matches</strong>
            <p>{target === 'Return' ? 'Rahul → ' + station : station + ' → Rahul'}</p>
            {pending ? (
              <p>Recorded condition • {pending.condition}</p>
            ) : (
              <label>
                Condition
                <select
                  disabled={flagged}
                  value={condition}
                  onChange={(e) => change(e.target.value)}
                >
                  <option>No visible marks</option>
                  {target === 'Return' && <option>Visible mark • inspection needed</option>}
                </select>
              </label>
            )}
            <button className="btn" onClick={submit}>
              {pending ? 'Confirm ' + target.toLowerCase() : 'Confirm and request approval'}
            </button>
            <button
              className="btn secondary"
              onClick={() => {
                update(
                  {
                    pending: undefined,
                    cases: [
                      incident(
                        d,
                        id,
                        'Damage',
                        'Condition disputed at handover. Custody unchanged.',
                      ),
                      ...d.cases,
                    ],
                  },
                  'Condition dispute opened',
                )
                close()
              }}
            >
              Dispute condition
            </button>
          </>
        )}
        {stage === 'wait' && (
          <>
            <h3>
              {id} • Waiting for {other}
              <Countdown expires={pending?.expires} />
            </h3>
            <p>
              Custody stays unchanged until both parties confirm. Switch roles to try the second
              confirmation.
            </p>
            <button className="btn" onClick={() => enter(other)}>
              Switch to {other}
            </button>
            <button
              className="btn secondary"
              onClick={() => {
                update({ pending: undefined }, 'Handover cancelled')
                close()
              }}
            >
              Cancel request
            </button>
          </>
        )}
        {stage === 'done' && (
          <>
            <CircleCheck className="text-emerald-700 mx-auto" style={{ width: 52, height: 52 }} />
            <h3>
              {target} confirmed • {id}
            </h3>
            <p>
              {d.receipts[0].id} / {d.receipts[0].time} IST • {d.receipts[0].condition}
            </p>
            <button className="btn" onClick={close}>
              Done
            </button>
          </>
        )}
      </div>
    </Modal>
  )
}

export function Report({ pack, close }: { pack: string; close: () => void }) {
  const { d, update } = useDemo()
  const [type, choose] = useState<Case['type']>('Damage'),
    [note, set] = useState(''),
    [photo, show] = useState('')
  return (
    <Modal title={'Report • ' + pack} onClose={close}>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (
            type === 'Missing' &&
            d.cases.some((c) => c.pack === pack && c.type === 'Missing' && !c.decision)
          ) {
            update({}, 'Recovery already open')
            close()
            return
          }
          const cases = [incident(d, pack, type, note.trim(), photo), ...d.cases]
          update(
            {
              cases,
              pending: d.pending?.pack === pack ? undefined : d.pending,
              packs: d.packs.map((b) =>
                b.id === pack
                  ? {
                      ...b,
                      status:
                        type === 'Missing' || b.status === 'Missing' ? 'Missing' : 'Inspection',
                    }
                  : b,
              ),
            },
            'Report recorded • ' + cases[0].id,
          )
          close()
        }}
      >
        <label>
          Issue
          <select value={type} onChange={(e) => choose(e.target.value as Case['type'])}>
            <option>Damage</option>
            <option>Missing</option>
          </select>
        </label>
        <label>
          What happened?
          <textarea required maxLength={400} value={note} onChange={(e) => set(e.target.value)} />
        </label>
        <label>
          Sample image only • stays in this tab
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (photo) URL.revokeObjectURL(photo)
              const valid =
                !f ||
                (['image/jpeg', 'image/png', 'image/webp'].includes(f.type) && f.size <= 5242880)
              e.target.setCustomValidity(valid ? '' : 'Use a JPG, PNG or WebP up to 5 MB.')
              e.target.reportValidity()
              show(valid && f ? URL.createObjectURL(f) : '')
            }}
          />
        </label>
        {photo && <img className="max-h-36" src={photo} alt="Local evidence preview" />}
        <button className="btn" disabled={!note.trim()}>
          Submit report
        </button>
      </form>
    </Modal>
  )
}

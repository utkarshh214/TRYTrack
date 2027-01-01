import { useState } from 'react'
import { Link } from 'react-router'
import {
  Camera,
  ClipboardCheck,
  Truck,
  Inbox,
  ArrowRight,
  Wrench,
  CheckCircle2,
  MapPin,
} from 'lucide-react'
import { useDemo, type Pack } from '@/demo'
import { Modal } from '@/ui'
import { transfer, centreName, stationName } from './service'

function Evidence({ pack, phase }: { pack: Pack; phase: 'before' | 'after' }) {
  const { d, update } = useDemo()
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(false)
  const image = pack[phase]
  const title = phase === 'before' ? 'Before repair' : 'After repair'
  return (
    <div>
      <label className="ops-photo">
        {image ? <img src={image} alt={title} /> : <Camera />}
        <b>{title}</b>
        <span>{image ? 'Replace image' : 'Add photo'}</span>
        <input
          className="sr-only"
          aria-label={title}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (!file) return
            if (
              !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
              file.size > 5 * 1024 * 1024
            ) {
              setError('Use JPG, PNG or WebP up to 5 MB.')
              return
            }
            setError('')
            const url = URL.createObjectURL(file)
            if (image?.startsWith('blob:')) URL.revokeObjectURL(image)
            update(
              {
                packs: d.packs.map((p) => (p.id === pack.id ? { ...p, [phase]: url } : p)),
              },
              title + ' photo added',
            )
          }}
        />
      </label>
      {image && (
        <button type="button" className="ops-more" onClick={() => setPreview(true)}>
          Preview
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      {preview && (
        <Modal title={title} onClose={() => setPreview(false)}>
          <img src={image} alt={title} />
        </Modal>
      )}
    </div>
  )
}
function WorkOrder({ pack }: { pack: Pack }) {
  const { d, update, enter } = useDemo()
  const [notes, edit] = useState('')
  const [approved, approve] = useState(false)
  const hasNote = pack.notes.at(-1)?.startsWith('Inspection ·')
  const incoming = pack.status === 'To repair'
  const live = pack.status === 'At repair'
  const issue = d.cases.find((c) => c.pack === pack.id && c.type === 'Damage')
  function save(send: boolean) {
    const noted = notes.trim()
      ? { ...pack, notes: [...pack.notes, 'Inspection · ' + notes.trim()] }
      : pack
    const next = send ? transfer(noted, 'repair', approved) : noted
    update(
      { packs: d.packs.map((p) => (p.id === pack.id ? next : p)) },
      pack.id + ' · ' + (send ? next.notes.at(-1) : 'Inspection saved'),
    )
    edit('')
    approve(false)
  }
  return (
    <section className="card ops-stack">
      <div className="ops-heading">
        <h2>{pack.id}</h2>
        <span className="ops-status" data-status={pack.status}>
          {pack.status}
        </span>
      </div>
      <div className="ops-route">
        <span className="ops-icon">
          <Truck />
        </span>
        <div>
          <span className="muted">Last confirmed custodian</span>
          <h3>{pack.holder}</h3>
        </div>
        {!live && (
          <>
            <ArrowRight />
            <div>
              <span className="muted">Destination</span>
              <h3>{pack.status === 'Returning' ? stationName : centreName}</h3>
            </div>
          </>
        )}
      </div>
      <div>
        <h3>{d.hi ? 'प्राप्ति रिपोर्ट' : 'Intake report'}</h3>
        <p className="muted">
          {issue?.description ?? 'Routine condition check. No linked damage report.'}
        </p>
        {issue?.photo && (
          <img
            alt="Intake report evidence"
            className="mt-3 rounded-xl max-h-48"
            src={issue.photo}
          />
        )}
        {issue && (
          <Link className="ops-more" to={'/review/' + issue.id}>
            View case {issue.id} <ArrowRight />
          </Link>
        )}
      </div>
      {incoming && (
        <>
          <p>Match the battery ID on the pack before accepting custody.</p>
          <button className="btn" onClick={() => save(true)}>
            <ClipboardCheck /> {d.hi ? 'प्राप्ति की पुष्टि करें' : 'Confirm receipt'}
          </button>
        </>
      )}
      {live && (
        <>
          <div>
            <h3>{d.hi ? 'जाँच के प्रमाण' : 'Inspection evidence'}</h3>
            <p className="muted">Optional sample images only. Previews stay in this session.</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Evidence pack={pack} phase="before" />
            <Evidence pack={pack} phase="after" />
          </div>
          <label>
            <b>{d.hi ? 'मरम्मत के नोट्स' : 'Maintenance notes'}</b>
            <textarea
              rows={3}
              maxLength={500}
              value={notes}
              placeholder="Describe your observations and action taken"
              onChange={(e) => edit(e.target.value)}
            />
          </label>
          <label className="ops-check">
            <input type="checkbox" checked={approved} onChange={(e) => approve(e.target.checked)} />
            {d.hi
              ? 'मैंने बैटरी की जाँच की है और इसे स्टेशन वापस भेजने की अनुमति देता हूँ।'
              : 'I reviewed this pack and approve its return to the station.'}
          </label>
          <div className="flex flex-wrap gap-2">
            <button className="btn secondary" disabled={!notes.trim()} onClick={() => save(false)}>
              {d.hi ? 'सहेजें और रोकें' : 'Save & hold'}
            </button>
            <button
              className="btn"
              disabled={!approved || (!notes.trim() && !hasNote)}
              onClick={() => save(true)}
            >
              {d.hi ? 'स्टेशन पर वापस भेजें' : 'Return to station'} <ArrowRight />
            </button>
          </div>
          <small className="muted">
            A maintenance note and technician approval are required for return.
          </small>
        </>
      )}
      {pack.status === 'Returning' && (
        <>
          <p>Awaiting confirmation from {stationName}.</p>
          <button className="btn" onClick={() => enter('station')}>
            {d.hi ? 'स्टेशन का पेज' : 'Switch to station'} <ArrowRight />
          </button>
        </>
      )}
      <div>
        <h3>{d.hi ? 'सर्विस रिकॉर्ड' : 'Service history'}</h3>
        {pack.notes.length ? (
          pack.notes.map((note, i) => (
            <p className="ops-row" key={i}>
              {note}
            </p>
          ))
        ) : (
          <p className="muted">No service notes yet.</p>
        )}
      </div>
    </section>
  )
}

export function Repair() {
  const { d } = useDemo()
  const [selection, select] = useState('')
  const orders = d.packs.filter((p) => ['To repair', 'At repair', 'Returning'].includes(p.status))
  const selected = orders.find((p) => p.id === selection) ?? orders[0]
  return (
    <div className="ops">
      <div>
        <div className="eyebrow flex gap-2 items-center">
          <MapPin size={15} />
          {centreName} · Repair centre
        </div>
        <h1>{d.hi ? 'तकनीशियन डैशबोर्ड' : 'Technician workbench'}</h1>
      </div>
      <div className="ops-grid ops-repair">
        <div className="ops-stack">
          {(
            [
              ['To repair', 'Incoming', Inbox],
              ['At repair', 'Under inspection', Wrench],
              ['Returning', 'Returning', CheckCircle2],
            ] as const
          ).map(([status, label, Icon]) => {
            const group = orders.filter((p) => p.status === status)
            return (
              <section className="card" key={status}>
                <div className="ops-heading">
                  <h2>
                    {label} ({group.length})
                  </h2>
                  <Icon size={20} />
                </div>
                {group.map((p) => (
                  <button
                    key={p.id}
                    className="ops-row"
                    aria-pressed={selected?.id === p.id}
                    onClick={() => select(p.id)}
                  >
                    <b>{p.id}</b>
                    <ArrowRight />
                  </button>
                ))}
                {!group.length && <p className="muted mt-3">No packs in this step.</p>}
              </section>
            )
          })}
        </div>
        {selected ? (
          <WorkOrder key={selected.id} pack={selected} />
        ) : (
          <div className="card ops-empty">
            <Inbox />
            All transfers complete
          </div>
        )}
      </div>
    </div>
  )
}

import { Workflow, Findings } from '@/OperationsDesk'
import { findings } from '@/workflows'
import { Replay, Wipe } from './Replay'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Clock3,
  Download,
  FileText,
  History,
  Maximize2,
  MessageSquare,
  TriangleAlert,
} from 'lucide-react'
import { useDemo, type Pack } from '@/demo'
import { Badge } from '@/components/ui/badge'
import { Modal } from '@/ui'
import { reviewWindow, sample } from './record'
import { CaseArt } from './CaseArt'
import {
  amend,
  reportText,
  closeReason,
  evidenceNeeded,
  type FileRecord,
  type Step,
} from './investigation'
import './review.css'

const interval = reviewWindow(sample)!
const help = [
  'Issue confirmed by Rahul and station staff. No visible mark recorded.',
  'Both parties confirmed receipt RT-0241. The return record shows no visible mark.',
  'The request does not show who received the battery. Check the transport handover.',
  'A technician reported a mark. This observation alone cannot establish how it happened.',
]

function Timeline({ pack }: { pack: string }) {
  const { d } = useDemo()
  const events = d.receipts.filter((r) => r.pack === pack)
  return (
    <section className="card">
      <div className="rv-title">
        <h2>{d.hi ? 'हस्तांतरण क्रम' : 'Custody timeline'}</h2>
        <small>IST</small>
      </div>
      {pack === 'B-1042' ? (
        <>
          <Replay />
          <ol className="rv-events">
            {sample.map((e, i) => (
              <li key={e.time}>
                <time>{e.time}</time>
                <span className={'rv-dot ' + (e.confirmed ? '' : 'rv-wait')}>
                  {e.confirmed ? <Check /> : i === 2 ? <Clock3 /> : <TriangleAlert />}
                </span>
                <details className={i === 2 ? 'rv-gap' : ''}>
                  <summary>
                    <span>
                      <strong>{e.title}</strong>
                      <small>{e.place}</small>
                      {i === 2 && <b>Receiving confirmation missing</b>}
                    </span>
                    <ChevronDown size={16} />
                  </summary>
                  <p>{help[i]}</p>
                </details>
              </li>
            ))}
          </ol>
        </>
      ) : events.length ? (
        events.map((e) => (
          <details key={e.id}>
            <summary>
              {e.time} · {e.kind} · {e.id} <ChevronDown size={16} />
            </summary>
            {e.condition}
          </details>
        ))
      ) : (
        <p>No handover receipts recorded for this battery.</p>
      )}
    </section>
  )
}

function Compare() {
  const [zoom, setZoom] = useState<number>()
  const labels = ['13:30 · Return', '15:10 · Inspection']
  return (
    <section className="card">
      <h2>Condition comparison</h2>
      <Wipe />
      <div className="rv-compare">
        {labels.map((label, i) => (
          <button key={label} type="button" onClick={() => setZoom(i)}>
            <CaseArt mark={!!i} />
            <span>
              {label}
              <Maximize2 size={14} />
            </span>
          </button>
        ))}
      </div>
      <small>Demo illustrations · Select either view to inspect the casing.</small>
      {zoom !== undefined && (
        <Modal title={labels[zoom]} onClose={() => setZoom(undefined)}>
          <CaseArt mark={!!zoom} />
          <p className="my-4">
            {zoom
              ? 'Mark visible on the lower right panel.'
              : 'No visible marks recorded on this side.'}
          </p>
          <button className="btn secondary" onClick={() => setZoom(1 - zoom)}>
            Compare with {labels[1 - zoom]}
          </button>
        </Modal>
      )}
    </section>
  )
}

function Details({ pack }: { pack: Pack }) {
  return (
    <dl>
      {[
        ['Recorded custodian', pack.holder],
        ['Last reported location', pack.location],
        ['Condition', pack.status],
      ].map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function ReviewActions({ file }: { file: FileRecord }) {
  const { d, update } = useDemo()
  const [step, choose] = useState<Step>()
  const [value, write] = useState('')
  const driverCase = file.id === '024'
  const final = !!file.decision && !file.appeal
  const involved =
    file.type !== 'Transport' &&
    (file.reportedBy === 'driver' || d.receipts.some((r) => r.pack === file.pack))
  const labels = {
    response: file.response ? 'Add a response' : 'Submit response',
    request: d.hi ? 'सबूत माँगें' : 'Request evidence',
    decision: file.appeal
      ? 'Record appeal decision'
      : driverCase
        ? d.hi
          ? 'ड्राइवर पर आरोप बंद करें'
          : 'Close driver allegation'
        : 'Record decision',
    appeal: d.hi ? 'अपील करें' : 'Appeal decision',
  }
  const button = (action: Step, secondary = false) => (
    <button
      className={'btn ' + (secondary ? 'secondary' : '')}
      onClick={() => {
        choose(action)
        write(
          action === 'request' && file.pack === 'B-1042'
            ? evidenceNeeded
            : action === 'decision' && driverCase && !file.appeal
              ? closeReason
              : '',
        )
      }}
    >
      {labels[action]}
    </button>
  )
  return (
    <section className="card rv-actions">
      <h2>{d.role === 'admin' ? 'Reviewer actions' : 'Case activity'}</h2>
      {file.request && (
        <p>
          <strong>Evidence requested</strong>
          <br />
          {file.request}
        </p>
      )}
      {file.decision && (
        <p>
          <strong>{file.appeal ? 'Previous decision' : 'Decision recorded'}</strong>
          <br />
          {file.decision}
        </p>
      )}
      {file.appeal && (
        <p>
          <strong>Appeal pending</strong>
          <br />
          {file.appeal}
        </p>
      )}
      {driverCase && file.decision && (
        <Link className="rv-link" to="/review/T024">
          Transport review T024 <ArrowUpRight size={16} />
        </Link>
      )}
      {!final && d.role === 'admin' && (
        <>
          <p>
            {driverCase
              ? 'The records do not establish that Rahul caused the damage. Review the transfer separately.'
              : file.type === 'Transport'
                ? 'Contact both transport parties before concluding who held the pack.'
                : 'Review the evidence and ask affected parties for their account before deciding.'}
          </p>
          {button('request', true)}
          {((!file.exception && !file.recovery && file.type !== 'Missing') || file.appeal) &&
            button('decision')}
        </>
      )}
      {d.role === 'driver' && involved && button(final ? 'appeal' : 'response')}
      {final && <small>No pending appeal</small>}
      {file.history?.length ? (
        <details>
          <summary>
            <History size={16} /> Activity ({file.history.length}) <ChevronDown size={16} />
          </summary>
          {file.history.map((h, i) => (
            <p key={i}>{h}</p>
          ))}
        </details>
      ) : null}
      {step && (
        <Modal title={labels[step]} onClose={() => choose(undefined)}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!value.trim()) return
              update(
                { cases: amend(d.cases, file.id, step, value) },
                'Case ' + file.id + ' • ' + step + ' recorded',
              )
              choose(undefined)
            }}
          >
            <label>
              {step === 'decision'
                ? 'Reason for decision'
                : step === 'request'
                  ? 'Evidence needed'
                  : 'Your statement'}
              <textarea
                autoFocus
                className="my-3 w-full"
                required
                maxLength={700}
                rows={4}
                value={value}
                onChange={(e) => write(e.target.value)}
              />
            </label>
            <p className="muted mb-4">
              {step === 'decision' && driverCase
                ? 'This closes only the allegation against Rahul. Transport review T024 remains separate.'
                : 'Demo only. No messages will be sent outside TRYTrack.'}
            </p>
            <button className="btn" disabled={!value.trim()}>
              {step === 'decision'
                ? 'Confirm decision'
                : step === 'request'
                  ? 'Confirm request'
                  : 'Submit'}
            </button>
          </form>
        </Modal>
      )}
    </section>
  )
}

export function Review() {
  const { id = '024' } = useParams()
  const { d } = useDemo()
  const file = d.cases.find((c) => c.id === id)
  const pack = d.packs.find((p) => p.id === file?.pack)
  if (!file || !pack)
    return (
      <Link className="btn" to="/review/024">
        Case unavailable · Open example
      </Link>
    )
  const original = id === '024' || id === 'T024'
  const checks = original
    ? [
        'Return record',
        'Inspection record',
        ...(id === '024' ? [file.response ? 'Driver statement' : null] : []),
        null,
      ]
    : file.recovery
      ? [
          'Incident report',
          file.recovery.site ? 'Serial check' : null,
          file.recovery.condition ? 'Inspection' : null,
          file.recovery.phase === 'Released' ? 'Supervisor approval' : null,
        ]
      : file.exception
        ? ['Receipt', 'Witness note', file.decision ? 'Supervisor review' : null]
        : ['Incident report', file.photo ? 'Image' : null, file.response ? 'Statement' : null]
  const count = checks.filter(Boolean).length
  const report = [
    reportText(file, pack.holder),
    ...findings(d, file).map((row) => row.join(' · ')),
    'Evidence completeness ' + Math.round((100 * count) / checks.length) + '%',
  ].join('\n')
  const closed = file.decision && !file.appeal
  return (
    <div className="investigate" key={id}>
      <div className="paper-report">{report}</div>
      <div className="rv-header">
        <button className="btn secondary print:hidden" onClick={() => window.print()}>
          Print / Save PDF
        </button>
        <div>
          <div className="eyebrow">
            Investigation workspace · {file.type} · {file.date}
          </div>
          <h1>
            {d.hi ? 'मामला' : 'Case'} {file.id}{' '}
            <Badge tone={closed ? 'green' : 'amber'}>
              {closed ? 'Resolved' : file.appeal ? 'Appeal' : 'In review'}
            </Badge>
          </h1>
        </div>
        <a
          className="btn secondary"
          download={'TRYTrack-' + id + '.txt'}
          href={'data:text/plain;charset=utf-8,' + encodeURIComponent(report)}
        >
          <Download size={17} />
          Download report
        </a>
      </div>
      <div className="rv-grid">
        <div className="rv-stack">
          <section className="card">
            <Link className="rv-link" to={'/passport/' + pack.id}>
              <h2>{pack.id}</h2>
              <ArrowUpRight size={19} />
            </Link>
            <p>{file.description}</p>
            <Details pack={pack} />
            {original && (
              <div className="rv-parties">
                <small>Involved parties</small>Rahul · Station 02 · Route 12 · Sector 16 repair
                centre
              </div>
            )}
            {file.photo && (
              <img className="mt-3 rounded-xl" src={file.photo} alt="Submitted incident evidence" />
            )}
          </section>
          <section className="card">
            <h2>Transaction history</h2>
            {d.receipts
              .filter((x) => x.pack === file.pack)
              .map((x) => (
                <details key={x.id}>
                  <summary>
                    {x.time} · {x.kind} · {x.id}
                  </summary>
                  {x.condition}
                </details>
              ))}
            {pack.notes.map((note, i) => (
              <p key={i}>{note}</p>
            ))}
            {!pack.notes.length && !d.receipts.some((x) => x.pack === file.pack) && (
              <small>No recorded transactions</small>
            )}
            <h2 className="mt-3">Associated cases</h2>
            {d.cases
              .filter((x) => x.id !== id && x.pack === file.pack && d.role !== 'driver')
              .map((x) => (
                <Link key={x.id} className="rv-link" to={'/review/' + x.id}>
                  #{x.id} · {x.type} ↗
                </Link>
              ))}
            {(d.role === 'driver' || !d.cases.some((x) => x.id !== id && x.pack === file.pack)) && (
              <small>No other visible cases</small>
            )}
          </section>
        </div>
        <div className="rv-stack">
          <Timeline pack={pack.id} />
          {original && <Compare />}
          <section className="card">
            <h2 className="flex items-center gap-2">
              <MessageSquare size={17} />
              {id === 'T024' ? 'Linked record' : 'Driver response'}
            </h2>
            {id === 'T024' ? (
              <Link className="rv-link" to="/review/024">
                Driver review 024 <ArrowUpRight size={16} />
              </Link>
            ) : (
              <p>{file.response || 'No statement received yet.'}</p>
            )}
            {id === '024' && (
              <details>
                <summary>
                  <FileText size={16} />
                  Receipt RT-0241 <ChevronDown size={16} />
                </summary>
                Return · 13:30 IST
                <br />
                Rahul to Ballabhgarh 02
                <br />
                Both confirmed
              </details>
            )}
          </section>
        </div>

        <div className="rv-stack">
          <Workflow file={file} />
          <section className="card rv-highlight">
            {original && (
              <>
                <h2>Interval to review</h2>
                <div className="rv-window">
                  {interval.from} <ArrowRight size={23} /> {interval.to}
                </div>
              </>
            )}
            <div className="rv-title">
              <strong>Evidence on file</strong>
              <strong>
                {Math.round((count * 100) / checks.length)}% · {count}/{checks.length}
              </strong>
            </div>
            <div className="rv-progress">
              {checks.map((v, i) => (
                <span className={v ? 'rv-filled' : ''} key={i} />
              ))}
            </div>
            <small>Record completeness only. This score cannot establish fault.</small>
            <small>{checks.filter(Boolean).join(' · ')}</small>
            <p>
              {original
                ? 'Missing: 14:15 receiving confirmation.'
                : 'Check for missing evidence before closing.'}
            </p>
          </section>
          <Findings file={file} />
          <ReviewActions file={file} />
        </div>
      </div>
    </div>
  )
}

export function Passport() {
  const { id = 'B-1042' } = useParams()
  const { d } = useDemo()
  const pack = d.packs.find((p) => p.id === id)
  if (!pack)
    return (
      <Link className="btn" to="/passport/B-1042">
        Unknown battery · Open example
      </Link>
    )
  return (
    <div className="passport-page">
      <div className="rv-header">
        <button className="btn secondary print:hidden" onClick={() => window.print()}>
          Print / Save PDF
        </button>
        <h1>{d.hi ? 'बैटरी पासपोर्ट' : 'Battery passport'}</h1>
        <Badge>Demo EV Network</Badge>
      </div>
      <div className="rv-grid">
        <section className="card">
          <h2>{pack.id}</h2>
          <div className="rv-art">
            <CaseArt id={pack.id} />
          </div>
          <small>Model illustration · Registered owner: Demo EV Network</small>
          <Details pack={pack} />
        </section>
        <div className="rv-stack">
          <Timeline pack={pack.id} />
          <section className="card">
            <h2>Incident records</h2>
            {d.cases.some((c) => c.pack === id) ? (
              d.cases
                .filter((c) => c.pack === id)
                .map((c) => (
                  <Link className="rv-link" key={c.id} to={'/review/' + c.id}>
                    {c.type} · Case {c.id}
                    <ArrowRight size={17} />
                  </Link>
                ))
            ) : (
              <p>No incidents recorded.</p>
            )}
            {(pack.before || pack.after) && (
              <div className="rv-compare">
                {pack.before && <img alt="Before repair" src={pack.before} />}
                {pack.after && <img alt="After repair" src={pack.after} />}
              </div>
            )}
            {pack.notes.length > 0 && (
              <>
                <h2>Maintenance notes</h2>
                {pack.notes.map((note, i) => (
                  <p key={i}>{note}</p>
                ))}
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

import { useRef, useState } from 'react'
import { ArrowRight, BatteryCharging, Clock3, Download, FileCheck2 } from 'lucide-react'
import { Modal } from '../ui'
import type { OpsProps, Pack, Snapshot } from './model'

export function openPanel(view: 'passport' | 'cases' | 'repairs', serial?: string) {
  window.dispatchEvent(new CustomEvent('trytrack:open', { detail: { view, serial } }))
}
export const date = (x: string) =>
  new Date(x).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  }) + ' IST'
export type T = (en: string, hi: string) => string

export function Pages({
  page,
  count,
  go,
}: {
  page: number
  count: number
  go: (n: number) => void
}) {
  if (count <= 6) return null
  return (
    <div className="flex flex-wrap justify-between items-center gap-2">
      <button className="btn secondary" disabled={!page} onClick={() => go(page - 1)}>
        Previous
      </button>
      <small>
        {page + 1} / {Math.ceil(count / 6)}
      </small>
      <button
        className="btn secondary"
        disabled={page * 6 + 6 >= count}
        onClick={() => go(page + 1)}
      >
        Next
      </button>
    </div>
  )
}

type Props = OpsProps & { t: T }
function TransferDialog({
  data,
  busy,
  act,
  pack,
  close,
  t,
}: Props & { pack: Pack; close: () => void }) {
  const [condition, mark] = useState(pack.condition === 'marked' ? 'marked' : 'clear')
  const [receiver, set] = useState(
    () =>
      data.stations.find((x) => x.code === pack.station)?.code ??
      data.stations.find((x) => x.code === 'S02')?.code ??
      data.stations[0]?.code ??
      '',
  )
  const [code, write] = useState('')
  const driver = data.me.kind === 'driver'
  const node = useRef<{ key: string; id: string } | null>(null)
  const [error, say] = useState('')
  const target = driver ? receiver : code.trim().toUpperCase()
  return (
    <Modal title={t('Confirm handover', 'हस्तांतरण जाँचें')} onClose={close}>
      <form
        className="grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!target || busy) return
          if (!crypto.randomUUID) {
            say('Use HTTPS or localhost for transfers.')
            return
          }
          const payload = {
            serial: pack.serial,
            version: pack.version,
            condition,
            receiver: target,
          }
          const key = JSON.stringify(payload)
          if (node.current?.key !== key) node.current = { key, id: crypto.randomUUID() }
          if (await act('request', { ...payload, id: node.current.id })) close()
          else say('No new handover confirmed. Close this form and check the latest records.')
        }}
      >
        <strong>
          {pack.serial} · {pack.holder} → {target || '…'}
        </strong>
        {driver ? (
          <>
            <label>
              {t('Receiving station', 'बैटरी लेने वाला स्टेशन')}
              <select required value={receiver} onChange={(e) => set(e.target.value)}>
                {data.stations.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.label} · {s.code}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('Condition', 'स्थिति')}
              <select value={condition} onChange={(e) => mark(e.target.value)}>
                <option value="clear">{t('No visible marks', 'कोई निशान नहीं')}</option>
                <option value="marked">{t('Visible damage', 'क्षति दिख रही है')}</option>
              </select>
            </label>
          </>
        ) : (
          <label>
            Receiving driver ID
            <input required maxLength={32} value={code} onChange={(e) => write(e.target.value)} />
          </label>
        )}
        <p>
          {t(
            'Check both IDs first. The recipient has two minutes to accept.',
            'दोनों आईडी जाँचें। स्वीकृति के लिए दो मिनट हैं।',
          )}
        </p>
        {error && <p role="alert">{error}</p>}
        <button className="btn" disabled={busy || !target}>
          {t('Request handover', 'अनुरोध भेजें')}
          <ArrowRight size={17} />
        </button>
      </form>
    </Modal>
  )
}

export function Inventory({
  data,
  busy,
  act,
  t,
  state,
  filter,
  site,
  scope,
}: Props & {
  state: string
  filter: (s: string) => void
  site: string
  scope: (s: string) => void
}) {
  const [q, search] = useState(''),
    [page, go] = useState(0),
    [choice, choose] = useState<Pack>()
  const driver = data.me.kind === 'driver'
  const actor = data.me.kind === 'station' ? data.me.station : data.me.code
  const locked = (p: Pack) => data.pending.some((t) => t.serial === p.serial)
  const matches = data.packs.filter(
    (p) =>
      (!site || p.station === site) &&
      (!state || state === p.state) &&
      (p.serial + ' ' + p.holder).toLowerCase().includes(q.toLowerCase().trim()),
  )
  const cursor = Math.max(0, Math.min(page, Math.ceil(matches.length / 6) - 1))
  const valid =
    choice &&
    data.packs.find(
      (p) =>
        p.serial === choice.serial &&
        p.version === choice.version &&
        p.holder === actor &&
        !locked(p),
    )
  return (
    <section id="pilot-stock" className="card grid gap-4 scroll-mt-5">
      <h2 className="flex gap-2 items-center">
        <BatteryCharging />
        {driver ? t('My battery', 'मेरी बैटरी') : 'Battery inventory'}
      </h2>
      {!driver && (
        <div className="grid gap-2">
          <input
            type="search"
            aria-label="Search inventory"
            placeholder="Search by serial or holder"
            value={q}
            onChange={(e) => {
              search(e.target.value)
              go(0)
            }}
          />
          <div className="flex flex-wrap gap-2">
            <select
              className="flex-1 min-w-32"
              aria-label="Battery state"
              value={state}
              onChange={(e) => {
                filter(e.target.value)
                go(0)
              }}
            >
              <option value="">All states</option>
              {[...new Set([...data.packs.map((p) => p.state), state])].filter(Boolean).map((s) => (
                <option value={s} key={s}>
                  {s}
                </option>
              ))}
            </select>
            {data.me.kind === 'admin' && (
              <select
                className="flex-1 min-w-32"
                aria-label="Station filter"
                value={site}
                onChange={(e) => {
                  scope(e.target.value)
                  go(0)
                }}
              >
                <option value="">All stations</option>
                {data.stations.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      )}
      {matches.slice(6 * cursor, 6 * cursor + 6).map((p) => (
        <div
          key={p.serial}
          className="flex justify-between items-center flex-wrap gap-2 border-t border-slate-200 pt-3"
        >
          <button className="text-left" onClick={() => openPanel('passport', p.serial)}>
            <strong className="text-teal-800">{p.serial} ↗</strong>
            <span className="block muted text-sm">
              {p.holder} · {p.state} {locked(p) && '· Pending'}
            </span>
          </button>
          {p.holder === actor &&
            !locked(p) &&
            ((driver && p.state === 'issued') ||
              (data.me.kind === 'station' && p.state === 'available')) && (
              <button className="btn" disabled={busy} onClick={() => choose(p)}>
                {driver ? t('Return', 'वापस करें') : 'Issue'} {p.serial}
              </button>
            )}
        </div>
      ))}
      {!matches.length && (
        <p className="muted">
          {driver
            ? t('No battery assigned. Check incoming requests.', 'अभी कोई बैटरी नहीं। अनुरोध जाँचें।')
            : 'No matching batteries.'}
        </p>
      )}
      <Pages page={cursor} count={matches.length} go={go} />
      {valid && (
        <TransferDialog {...{ data, busy, act, t }} pack={valid} close={() => choose(undefined)} />
      )}
    </section>
  )
}

export function Pending({ data, busy, act, t }: Props) {
  const actor = data.me.kind === 'station' ? data.me.station : data.me.code
  return (
    <section className="card grid gap-4 scroll-mt-5" id="pilot-pending">
      <h2 className="flex items-center gap-2">
        <Clock3 />
        {t('Pending handovers', 'लंबित अनुरोध')}
      </h2>
      {!data.pending.length && (
        <p className="muted">{t('No pending requests.', 'कोई अनुरोध नहीं है।')}</p>
      )}
      {data.pending.map((x) => (
        <div key={x.id} className="grid gap-3 border-t pt-3 border-slate-200">
          <strong>
            {x.serial} · {x.sender} → {x.receiver}
          </strong>
          <p>
            {t('Condition', 'स्थिति')} · {x.condition}
            <br />
            {t('Expires', 'समय सीमा')} {date(x.expires)}
          </p>
          {actor === x.receiver && (
            <>
              <button className="btn" disabled={busy} onClick={() => act('confirm', { id: x.id })}>
                {t('Confirm receipt', 'प्राप्ति की पुष्टि करें')}
              </button>
              <button
                className="btn secondary"
                disabled={busy}
                onClick={() => act('decline', { id: x.id })}
              >
                {t('Decline', 'अस्वीकार करें')}
              </button>
            </>
          )}
          {actor === x.sender && (
            <button
              className="btn secondary"
              disabled={busy}
              onClick={() => act('cancel', { id: x.id })}
            >
              {t('Cancel request', 'अनुरोध रद्द करें')}
            </button>
          )}
        </div>
      ))}
    </section>
  )
}

export function History({ data, t }: { data: Snapshot; t: T }) {
  const [page, go] = useState(0)
  const current = Math.max(0, Math.min(page, Math.ceil(data.receipts.length / 6) - 1))
  return (
    <section className="card grid gap-3 scroll-mt-5" id="pilot-history">
      <h2 className="flex items-center gap-2">
        <FileCheck2 />
        {t('Recent receipts', 'हाल की रसीदें')}
      </h2>
      {!data.receipts.length && (
        <p className="muted">
          {t('Receipts appear after both parties confirm.', 'दोनों की पुष्टि के बाद रसीद दिखेगी।')}
        </p>
      )}
      {data.receipts.slice(6 * current, 6 * current + 6).map((r) => (
        <details key={r.transfer_id} className="border-t border-slate-200 pt-3">
          <summary className="min-h-11">
            {r.serial} · {r.sender} → {r.receiver} · {date(r.confirmed)}
          </summary>
          <p className="my-2">
            {r.condition} · {r.result}
          </p>
          <p className="text-xs muted break-all mb-3">{r.transfer_id}</p>
          <a
            className="btn secondary"
            download={r.transfer_id + '.json'}
            href={
              'data:application/json;charset=utf-8,' +
              encodeURIComponent(JSON.stringify(r, null, 2))
            }
          >
            <Download />
            {t('Save receipt', 'रसीद सहेजें')}
          </a>
        </details>
      ))}
      <Pages page={current} count={data.receipts.length} go={go} />
    </section>
  )
}

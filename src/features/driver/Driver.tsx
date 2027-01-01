import { useState } from 'react'
import { Link } from 'react-router'
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  ScanLine,
  Repeat2,
  Clock3,
  Flag,
  Download,
  MapPin,
} from 'lucide-react'
import { motion } from 'motion/react'
import { useDemo } from '@/demo'
import { active } from '@/seed'
import { Badge } from '@/components/ui/badge'

export function History() {
  const { d } = useDemo()
  return (
    <section className="card">
      <h2 className="mb-3">{d.hi ? 'आज की रसीदें' : 'Today’s receipts'}</h2>
      {d.receipts.map((r) => (
        <details key={r.id} className="receipt">
          <summary>
            <span className="ico">{r.kind === 'Issue' ? <ArrowDownLeft /> : <ArrowUpRight />}</span>
            <div className="flex-1">
              <b>
                {r.pack} {r.kind === 'Issue' ? 'received' : 'returned'}
              </b>
              <p className="text-xs muted">
                {r.time} IST • {r.id}
              </p>
            </div>
            <ChevronRight />
          </summary>
          <p className="mb-3">
            {r.condition} • {r.manual ? 'Supervisor verified' : 'Both confirmed'}
          </p>
          <a
            className="btn secondary mb-4"
            download={r.id + '.txt'}
            href={
              'data:text/plain;charset=utf-8,' +
              encodeURIComponent(
                [
                  'TRYTrack / simulated receipt',
                  'Rahul • 01 Jan 2027',
                  r.id,
                  r.pack,
                  r.kind,
                  r.time + ' IST',
                  r.condition,
                  r.manual ? 'Supervisor verified' : 'Both confirmed',
                ].join('\n'),
              )
            }
          >
            <Download />
            Save receipt
          </a>
        </details>
      ))}
    </section>
  )
}

export function Driver() {
  const { d, scan, report } = useDemo(),
    pack = active(d)
  const t = (en: string, hi: string) => (d.hi ? hi : en)
  const [detail, open] = useState(false)
  const disputes = d.cases.filter(
    (c) =>
      c.type !== 'Transport' &&
      (c.reportedBy === 'driver' || d.receipts.some((r) => r.pack === c.pack)),
  )
  return (
    <>
      <p className="muted mb-2">
        Friday, 1 January 2027 · {d.receipts[0].time > '15:17' ? d.receipts[0].time : '15:17'} IST
      </p>
      <div className="eyebrow mb-2">
        {d.hi ? 'डेमो · स्थानीय डेटा' : 'Demo · local session'}
        {d.pending ? ' · Confirmation pending' : ''}
      </div>
      <h1 className="mb-6">{t('Good afternoon, Rahul', 'नमस्ते, राहुल')}</h1>
      <div className="driver-grid">
        <div className="grid gap-4 content-start">
          <div className="card active-pack">
            <div className="flex items-center">
              <div className="flex-1">
                <p className="muted">{t('Current battery', 'वर्तमान बैटरी')}</p>
                <h2 className="text-3xl my-2">
                  {pack ? (
                    <Link to={'/passport/' + pack.id} className="inline-flex items-center">
                      {pack.id}
                      <ChevronRight />
                    </Link>
                  ) : (
                    t('None', 'कोई नहीं')
                  )}
                </h2>
                {pack && (
                  <Badge tone={pack.status === 'In use' ? 'green' : 'amber'}>
                    {pack.status === 'In use'
                      ? t('In your custody', 'आपके पास')
                      : pack.status + ' reported'}
                  </Badge>
                )}
              </div>
              {pack && (
                <motion.img
                  className="pack-art"
                  alt="Illustration of a swap battery"
                  src="/driver-pack.svg"
                  initial={{ y: 6 }}
                  animate={{ y: 0 }}
                />
              )}
            </div>
            {pack && (
              <p className="flex gap-2 text-sm mt-2 mb-5">
                <MapPin />
                {pack.location} · {d.receipts[0].time} IST
              </p>
            )}
            <div className="flex flex-wrap gap-2 mt-3">
              <button className="btn flex-1" onClick={() => scan()}>
                <ScanLine />
                {d.pending ? t('Review request', 'अनुरोध देखें') : t('Scan battery', 'स्कैन करें')}
              </button>
              {pack && (
                <button className="btn secondary" onClick={() => report(pack.id)}>
                  <Flag />
                  {t('Report', 'रिपोर्ट')}
                </button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button className="card text-left" onClick={() => open(!detail)}>
              <Repeat2 />
              <h2 className="my-2">{d.receipts.filter((r) => r.kind === 'Issue').length}</h2>
              {t('Swaps today', 'आज के स्वैप')}
            </button>
            <button
              className="card text-left"
              aria-disabled={!d.pending}
              onClick={() => d.pending && scan()}
            >
              <Clock3 />
              <h2 className="my-2">{Number(!!d.pending)}</h2>
              {t('Pending requests', 'लंबित अनुरोध')}
            </button>
          </div>
          {detail && (
            <p className="card">
              {d.receipts
                .filter((r) => r.kind === 'Issue')
                .map((r) => r.pack + ' · ' + r.time)
                .join(' / ')}
            </p>
          )}
        </div>
        <div className="grid gap-4 content-start">
          <section className="card">
            <h2>{t('My cases', 'मेरे मामले')}</h2>
            {disputes.map((c) => (
              <Link
                className="flex items-center justify-between pt-4 gap-2"
                key={c.id}
                to={'/review/' + c.id}
              >
                <b>
                  {c.type} · {c.pack}
                </b>
                <Badge tone={c.decision ? 'green' : 'amber'}>
                  {c.appeal
                    ? 'Appealed'
                    : c.decision
                      ? 'Closed'
                      : c.request
                        ? 'Reply needed'
                        : 'In review'}
                </Badge>
                <ChevronRight />
              </Link>
            ))}
          </section>
          <History />
        </div>
      </div>
    </>
  )
}

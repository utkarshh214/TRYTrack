import type { Case, Demo, Pack } from './demo'
import { active, incident, station, validate } from './seed'
import { reviewWindow, sample } from './features/custody/record'

export function findings(d: Demo, c: Case) {
  const pack = d.packs.find((p) => p.id === c.pack)!
  const receipt = d.receipts.find((r) => r.pack === c.pack)
  const known = c.id === '024' || c.id === 'T024'
  const interval = known ? reviewWindow(sample) : null
  const minutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3))
  const facts = [
    ['Last confirmed custodian', c.recovery?.prior ?? pack.holder],
    ['Last recorded condition', receipt?.condition ?? 'Unknown'],
    ['First mark reported', interval ? interval.to + ' IST' : 'Not established'],
    [
      'Observation interval',
      interval ? minutes(interval.to) - minutes(interval.from) + ' min' : 'Unknown',
    ],
    [
      'Custody gap',
      interval?.gaps.map((e) => e.time + ' · ' + e.title).join(', ') || 'No verified interval',
    ],
    [
      'Next action',
      c.decision && !c.appeal
        ? 'Review completed'
        : c.exception
          ? 'Verify the return log and witness'
          : c.recovery?.phase === 'Located'
            ? 'Review condition before release'
            : c.type === 'Missing' || c.recovery
              ? 'Check station stock and recent arrivals'
              : interval?.gaps.length
                ? 'Request the Route 12 receiving receipt'
                : c.type === 'Mismatch'
                  ? 'Recheck the serial and last receipt'
                  : 'Request inspection records',
    ],
    ['Liability', 'Cannot be established automatically'],
  ]
  return facts
}
export function conflict(d: Demo, id: string) {
  const p = d.packs.find((b) => b.id === id)
  if (!p) return {}
  if (
    d.cases.some((c) => c.pack === id && !c.decision && c.description.startsWith('Custody check'))
  )
    return {}
  return {
    cases: [
      incident(
        d,
        id,
        'Mismatch',
        'Custody check · Issue blocked. Recorded holder ' +
          p.holder +
          '. Verify the serial and existing assignment.',
      ),
      ...d.cases,
    ],
  }
}
function record(
  d: Demo,
  c: Case,
  changes: Partial<Case>,
  log: string,
  patch: Partial<Pack> = {},
): Partial<Demo> {
  return {
    cases: d.cases.map((x) =>
      x.id === c.id ? { ...x, ...changes, history: [...(x.history ?? []), log] } : x,
    ),
    packs: d.packs.map((b) => (b.id === c.pack ? { ...b, ...patch, notes: [...b.notes, log] } : b)),
  }
}
export function recover(
  d: Demo,
  id: string,
  action: 'start' | 'locate' | 'release',
  serial = '',
  site = '',
  condition = '',
): Partial<Demo> | undefined {
  const c = d.cases.find((x) => x.id === id)
  const p = d.packs.find((x) => x.id === c?.pack)
  if (!c || !p || c.decision || c.exception || !(c.type === 'Missing' || c.id.startsWith('A')))
    return
  const r = c.recovery
  if (
    action === 'start' &&
    d.role === 'admin' &&
    !r &&
    !d.cases.some((x) => x.pack === p.id && x.recovery && x.recovery.phase !== 'Released')
  ) {
    return {
      ...record(
        d,
        c,
        { recovery: { phase: 'Searching', prior: p.holder } },
        'Operations alerted · issuance blocked',
        { status: 'Missing' },
      ),
      pending: d.pending?.pack === p.id ? undefined : d.pending,
      drafts: d.drafts.filter((x) => x !== p.id),
    }
  }
  if (p.status !== 'Missing') return
  if (
    action === 'locate' &&
    r?.phase === 'Searching' &&
    d.role === 'station' &&
    serial === p.id &&
    [station, 'Faridabad 04'].includes(site) &&
    ['Clear', 'Visible damage'].includes(condition)
  )
    return record(
      d,
      c,
      { recovery: { ...r, phase: 'Located', site, condition } },
      'Serial verified at ' + site + ' · ' + condition,
      { location: site },
    )
  if (action === 'release' && r?.phase === 'Located' && r.site && d.role === 'admin') {
    const status = r.condition === 'Clear' ? 'Charging' : 'Inspection'
    const decision = 'Recovery approved · ' + r.site + ' · ' + status
    return record(d, c, { recovery: { ...r, phase: 'Released' }, decision }, decision, {
      status,
      holder: r.site,
      location: r.site,
    })
  }
}
export function emergency(
  d: Demo,
  serial: string,
  reference: string,
  reason: string,
  note: string,
  offline: boolean,
): Partial<Demo> | undefined {
  const p = active(d)
  if (
    d.role !== 'station' ||
    !p ||
    p.id !== serial ||
    p.status !== 'In use' ||
    d.pending ||
    !reason ||
    !note.trim() ||
    !d.receipts.some(
      (r) =>
        r.id === reference &&
        r.pack === serial &&
        r.kind === 'Issue' &&
        r === d.receipts.find((b) => b.pack === serial),
    ) ||
    d.cases.some((c) => c.exception && !c.decision && c.pack === serial)
  )
    return
  const c = incident(d, serial, 'Mismatch', reason + ' · ' + note.trim())
  c.exception = { reason, reference, phase: offline ? 'Draft' : 'Submitted' }
  c.history = ['Station · ID and signed return checked · ' + reference]
  return { cases: [c, ...d.cases] }
}
export function supervise(
  d: Demo,
  id: string,
  action: 'submit' | 'approve' | 'reject',
): Partial<Demo> | undefined {
  const c = d.cases.find((x) => x.id === id)
  const e = c?.exception
  if (!c || !e || c.decision) return
  if (action === 'submit' && d.role === 'station' && e.phase === 'Draft')
    return record(
      d,
      c,
      { exception: { ...e, phase: 'Submitted' } },
      'Station · reconnected and submitted',
    )
  if (e.phase !== 'Submitted' || d.role !== 'admin') return
  if (action === 'reject')
    return record(
      d,
      c,
      {
        exception: { ...e, phase: 'Rejected' },
        decision: 'Exception rejected. Recheck identification.',
      },
      'Supervisor rejected · custody unchanged',
    )
  if (
    action !== 'approve' ||
    d.pending ||
    active(d)?.status !== 'In use' ||
    validate({ ...d, cases: d.cases.filter((x) => x.id !== id) }, 'Return', c.pack) ||
    d.receipts.find((x) => x.pack === c.pack)?.id !== e.reference
  )
    return
  const decision = 'Supervisor approved manual return · inspection required'
  return {
    ...record(d, c, { exception: { ...e, phase: 'Approved' }, decision }, decision, {
      holder: station,
      location: station,
      status: 'Inspection',
    }),
    receipts: [
      {
        manual: true,
        kind: 'Return',
        pack: c.pack,
        time: new Date(Date.UTC(2027, 0, 1, 15, 16 + d.receipts.length))
          .toISOString()
          .slice(11, 16),
        condition: 'Manual return · inspect before reuse',
        id: 'EX-' + id,
      },
      ...d.receipts,
    ],
  }
}

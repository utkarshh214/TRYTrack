import type { Demo, Status, Pack, Case, Receipt } from './demo'
export const station = 'Ballabhgarh 02'
export function initial(): Demo {
  const packs: Pack[] = []
  function pack(number: number, status: Status, holder = station, location = holder) {
    packs.push({ id: 'B-' + number, status, holder, location, notes: [] })
  }
  pack(1042, 'Inspection', station, 'Sector 16')
  pack(1088, 'In use', 'Rahul', station)
  pack(1101, 'To repair')
  pack(1102, 'At repair', 'Sector 16')
  pack(1103, 'Inspection')
  pack(1110, 'Overdue', 'Nisha', 'Faridabad 04')
  pack(1111, 'Missing', 'Aman', 'Faridabad 04')
  pack(1112, 'In use', 'Sana', 'Faridabad 04')
  pack(1113, 'In use', 'Amit', 'Faridabad 04')
  pack(9830, 'Charging')
  for (let i = 0; i < 10; i++) pack(1200 + i, i < 7 ? 'Available' : 'Charging')
  const cases: Case[] = [
    [
      '024',
      'B-1042',
      'Damage',
      '01 Jan 2027',
      'Casing mark observed at Sector 16.',
      'I returned the pack at 13:30. See RT-0241.',
      '',
      8,
    ],
    [
      '023',
      'B-1111',
      'Missing',
      '31 Dec 2026',
      'Driver reported a missing pack in Faridabad.',
      '',
      '',
      13,
    ],
    [
      '022',
      'B-1103',
      'Damage',
      '30 Dec 2026',
      'Loose handle reported at intake.',
      '',
      'Inspection booked. No driver liability established.',
      16,
    ],
    [
      '021',
      'B-1201',
      'Mismatch',
      '27 Dec 2026',
      'Returned ID differed from receipt.',
      '',
      'Serial confirmed by operator.',
      7,
    ],
    [
      '020',
      'B-1202',
      'Missing',
      '19 Dec 2026',
      'Pack missing from inventory.',
      '',
      'Recovered at station.',
      11,
    ],
    [
      '019',
      'B-1203',
      'Transport',
      '15 Dec 2026',
      'Receipt delayed in transit.',
      '',
      'Receiver confirmed.',
      10,
    ],
  ].map(([id, pack, type, date, description, response, decision, minutes]) => ({
    id,
    pack,
    type,
    date,
    description,
    response,
    decision,
    minutes,
    appeal: '',
    request: '',
    photo: undefined,
  })) as Case[]
  return {
    packs,
    cases,
    alerts: ['Case 024 • Casing mark reported at Sector 16'],
    receipts: [
      {
        id: 'RT-0242',
        pack: 'B-1088',
        kind: 'Issue',
        time: '13:32',
        condition: 'No visible marks',
      },
      {
        id: 'RT-0241',
        pack: 'B-1042',
        kind: 'Return',
        time: '13:30',
        condition: 'No visible marks',
      },
      {
        id: 'RT-0240',
        pack: 'B-1042',
        kind: 'Issue',
        time: '08:10',
        condition: 'No visible marks',
      },
      {
        id: 'RT-0239',
        pack: 'B-9830',
        kind: 'Return',
        time: '08:09',
        condition: 'No visible marks',
      },
    ],
    hi: false,
    role: 'admin',
    drafts: [],
  }
}
export function active(d: Demo) {
  return d.packs.find((p) => p.holder === 'Rahul')
}
export function validate(d: Demo, kind: Receipt['kind'], id: string) {
  const p = d.packs.find((p) => p.id === id)
  if (!p) return 'Unknown battery ID'
  if (d.cases.some((c) => c.pack === id && c.exception && !c.decision))
    return 'Manual return pending supervisor review.'
  if (
    p.status === 'Missing' ||
    d.cases.some((c) => c.pack === id && c.recovery && c.recovery.phase !== 'Released')
  )
    return 'Custody locked · recovery required.'
  if (kind === 'Issue' && (p.holder !== station || d.drafts.includes(id)))
    return 'Custody locked · verification required.'
  if (kind === 'Return' && active(d)?.id !== id)
    return 'Battery mismatch. Expected ' + (active(d)?.id ?? 'no active pack') + '.'
  if (kind === 'Issue' && active(d))
    return 'Return ' + active(d)?.id + ' before issuing a new pack.'
  if (kind === 'Issue' && (p.status !== 'Available' || p.holder !== station))
    return 'This battery is unavailable.'
  return ''
}
export function incident(
  d: Demo,
  pack: string,
  type: Case['type'],
  description: string,
  photo?: string,
): Case {
  return {
    reportedBy: d.role,
    id: String(19 + d.cases.length).padStart(3, '0'),
    pack,
    type,
    description,
    date: '01 Jan 2027',
    response: '',
    decision: '',
    request: '',
    appeal: '',
    photo,
  }
}
export function approve(d: Demo): Partial<Demo> | undefined {
  const p = d.pending
  if (
    !p ||
    (p.expires !== undefined && p.expires <= Date.now()) ||
    !['station', 'driver'].includes(d.role) ||
    p.by === d.role ||
    validate(d, p.kind, p.pack)
  )
    return
  const issue = p.kind === 'Issue',
    damaged = p.condition !== 'No visible marks'
  const sequence = d.receipts.length
  const receipt: Receipt = {
    id: 'RT-' + (239 + sequence),
    kind: p.kind,
    pack: p.pack,
    condition: p.condition,
    time: new Date(Date.UTC(2027, 0, 1, 15, 16 + sequence)).toISOString().slice(11, 16),
  }
  return {
    pending: undefined,
    receipts: [receipt, ...d.receipts],
    packs: d.packs.map((b) =>
      b.id === p.pack
        ? {
            ...b,
            status: issue ? 'In use' : damaged ? 'Inspection' : 'Charging',
            holder: issue ? 'Rahul' : station,
            location: station,
          }
        : b,
    ),
    cases:
      damaged && !d.cases.some((c) => c.pack === p.pack && c.type === 'Damage' && !c.decision)
        ? [incident(d, p.pack, 'Damage', p.condition), ...d.cases]
        : d.cases,
  }
}

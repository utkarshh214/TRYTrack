import type { Case } from '@/demo'
import { sample } from './record'

export type FileRecord = Case & { history?: string[] }
export type Step = 'request' | 'response' | 'decision' | 'appeal'
export const evidenceNeeded =
  'Please supply the transport receipt for Route 12, including its receiving time.'
export const closeReason =
  'The return record and later damage report do not establish that Rahul caused the mark.'

// Split the driver decision and the transport follow-up without creating duplicates on appeal.
export function amend(cases: FileRecord[], id: string, step: Step, message: string): FileRecord[] {
  const current = cases.find((c) => c.id === id)
  if (!current || !message.trim()) return cases
  const history = [...(current.history ?? [])]
  // Keep seeded statements when a second statement arrives.
  if (current[step] && !history.includes(step + ' • ' + current[step]))
    history.push(step + ' • ' + current[step])
  history.push(step + ' • ' + message.trim())
  const next: FileRecord = { ...current, [step]: message.trim(), history }
  if (step === 'decision') next.appeal = ''
  const result = cases.map((c) => (c.id === id ? next : c))
  if (id === '024' && step === 'decision' && !cases.some((c) => c.id === 'T024')) {
    result.unshift({
      id: 'T024',
      pack: current.pack,
      type: 'Transport',
      date: current.date,
      description:
        'The 14:15 transfer has no receiving confirmation. Check Route 12 with the receiving team.',
      response: '',
      request: current.request,
      decision: '',
      appeal: '',
    })
  }
  return result
}

export function reportText(c: FileRecord, holder: string) {
  return [
    'TRYTrack  /  DEMO CASE REPORT',
    c.date + '  •  ' + c.type + '  #' + c.id + '  /  ' + c.pack,
    'Recorded custodian: ' + holder,
    c.description,
    ...(c.pack === 'B-1042'
      ? sample.map(
          (e) =>
            e.time +
            ' IST   ' +
            e.title +
            ' • ' +
            e.place +
            ' • ' +
            (e.confirmed ? 'Confirmed' : 'Unconfirmed'),
        )
      : []),
    'Statement: ' + (c.response || 'None received'),
    'Evidence request: ' + (c.request || 'None'),
    'Decision: ' + (c.decision || 'Pending review'),
    'Appeal: ' + (c.appeal || 'None outstanding'),
    ...(c.id === '024' && c.decision ? ['Linked case: T024 (separate transport review)'] : []),
    ...(c.history ?? []),
    'Simulated data only. Image files are excluded.',
  ].join('\n\n')
}

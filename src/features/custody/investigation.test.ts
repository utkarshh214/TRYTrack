import { expect, it } from 'vitest'
import { amend, closeReason, reportText, type FileRecord } from './investigation'

const initial: FileRecord = {
  id: '024',
  pack: 'B-1042',
  date: '2027-01-01',
  type: 'Damage',
  description: 'Casing mark',
  response: 'Return recorded',
  request: '',
  decision: '',
  appeal: '',
}

it('keeps a single separate transport investigation open through appeal and second review', () => {
  const decided = amend([initial], '024', 'decision', closeReason)
  expect(decided[0]).toMatchObject({ id: 'T024', decision: '', response: '' })
  expect(initial.decision).toBe('')
  const contested = amend(decided, '024', 'appeal', 'New evidence')
  const resolved = amend(contested, '024', 'decision', 'Revised decision')
  expect(resolved).toHaveLength(2)
  expect(resolved[1].appeal).toBe('')
  expect(reportText(resolved[1], 'Station')).toContain('New evidence')
  expect(resolved[0].decision).toBe('')
})
it('does not close on an empty reason', () => {
  expect(amend([initial], '024', 'decision', '  ')).toEqual([initial])
})

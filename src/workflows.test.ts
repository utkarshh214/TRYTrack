import { it, expect } from 'vitest'
import { initial, validate, station } from './seed'
import { recover, supervise, emergency, conflict, findings } from './workflows'
it('gates recovery by role, serial and condition', () => {
  const d = initial()
  Object.assign(d, recover(d, '023', 'start'))
  expect(validate(d, 'Issue', 'B-1111')).toContain('locked')
  expect(recover(d, '023', 'release')).toBeUndefined()
  d.role = 'station'
  expect(recover(d, '023', 'locate', 'B-1088', station, 'Clear')).toBeUndefined()
  Object.assign(d, recover(d, '023', 'locate', 'B-1111', station, 'Visible damage'))
  expect(recover(d, '023', 'release')).toBeUndefined()
  d.role = 'admin'
  Object.assign(d, recover(d, '023', 'release'))
  expect(d.packs.find((p) => p.id === 'B-1111')?.status).toBe('Inspection')
  expect(recover(d, '023', 'release')).toBeUndefined()
})
it('requires a matching return and distinct supervisor', () => {
  const d = initial()
  d.role = 'station'
  expect(emergency(d, 'B-1088', 'RT-0241', 'No internet', 'Witness', true)).toBeUndefined()
  Object.assign(d, emergency(d, 'B-1088', 'RT-0242', 'No internet', 'Witness', true))
  const id = d.cases[0].id
  expect(validate(d, 'Return', 'B-1088')).toContain('supervisor')
  d.role = 'admin'
  expect(supervise(d, id, 'approve')).toBeUndefined()
  d.role = 'station'
  Object.assign(d, supervise(d, id, 'submit'))
  expect(supervise(d, id, 'approve')).toBeUndefined()
  d.role = 'admin'
  Object.assign(d, supervise(d, id, 'approve'))
  expect(d.receipts[0].manual).toBe(true)
  expect(supervise(d, id, 'approve')).toBeUndefined()
})
it('deduplicates conflicts and calculates observation interval', () => {
  const d = initial()
  expect(findings(d, d.cases[0]).flat()).toContain('100 min')
  expect(validate(d, 'Issue', 'B-1088')).toContain('locked')
  Object.assign(d, conflict(d, 'B-1088'))
  expect(conflict(d, 'B-1088')).toEqual({})
})

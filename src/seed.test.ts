import { expect, it } from 'vitest'
import { initial, approve, validate, active } from './seed'
import type { Demo } from './demo'
function request(): Demo {
  return {
    ...initial(),
    role: 'driver',
    pending: { kind: 'Return', pack: 'B-1088', by: 'driver', condition: 'No visible marks' },
  }
}
it('requires the other role, then commits only once', () => {
  const d = request()
  expect(approve(d)).toBeUndefined()
  d.role = 'station'
  Object.assign(d, approve(d))
  expect(active(d)).toBeUndefined()
  expect(d.receipts[0].kind).toBe('Return')
  expect(approve(d)).toBeUndefined()
  expect(validate(d, 'Issue', 'B-1200')).toBe('')
})
it('blocks a mismatch and a second issue', () => {
  expect(validate(initial(), 'Return', 'B-1042')).toContain('mismatch')
  expect(validate(initial(), 'Issue', 'B-1200')).toBeTruthy()
})
it('holds damaged returns for inspection', () => {
  const d = request()
  d.role = 'station'
  d.pending!.condition = 'Handle crack'
  const result = approve(d)
  expect(result?.packs?.find((p) => p.id === 'B-1088')?.status).toBe('Inspection')
  expect(result?.cases?.[0].type).toBe('Damage')
})
it('does not approve a stale request', () => {
  const d = request()
  d.role = 'station'
  d.pending!.expires = Date.now() - 1
  expect(approve(d)).toBeUndefined()
})

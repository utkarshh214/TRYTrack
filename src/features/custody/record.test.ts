import { expect, it } from 'vitest'
import { sample, reviewWindow } from './record'

it('uses the latest confirmed clear observation and shows the gap', () => {
  expect(reviewWindow(sample)).toEqual({from:'13:30',to:'15:10',gaps:[sample[2]]})
})
it('does not invent a starting point', () => {
  expect(reviewWindow(sample.slice(2))).toBeNull()
})
it('does not report a change without a mark', () => {
  expect(reviewWindow(sample.slice(0,3))).toBeNull()
})
it('ignores unconfirmed condition claims when selecting the start', () => {
  const events = sample.map((event,i) => i === 1 ? {...event,confirmed:false} : event)
  expect(reviewWindow(events)?.from).toBe('08:10')
})

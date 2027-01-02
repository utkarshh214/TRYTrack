import { it, expect } from 'vitest'
import type { Pack } from '@/demo'
import { transfer, stationName, centreName } from './service'

const pack: Pack = {
  id: 'B-9200',
  status: 'Inspection',
  location: stationName,
  holder: stationName,
  notes: [],
}
it('keeps custody until receipt and requires a technician decision', () => {
  const sent = transfer(pack, 'station')
  expect(sent.holder).toBe(stationName)
  expect(transfer(sent, 'station')).toBe(sent)
  const received = transfer(sent, 'repair')
  expect(received.holder).toBe(centreName)
  expect(transfer(received, 'repair')).toBe(received)
  const back = transfer(received, 'repair', true)
  expect(back.holder).toBe(centreName)
  expect(transfer(back, 'station')).toMatchObject({
    holder: stationName,
    status: 'Available',
  })
})
it('preserves the disputed demo record', () => {
  expect(transfer({ ...pack, id: 'B-1042' }, 'station').status).toBe('Inspection')
})
it('cannot dispatch an item the station has not received', () => {
  const withDriver = { ...pack, holder: 'Rahul' }
  expect(transfer(withDriver, 'station')).toBe(withDriver)
})

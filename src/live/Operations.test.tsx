import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { Operations } from './Operations'
import type { Role, Snapshot } from './model'

function snapshot(kind: Role): Snapshot {
  const now = '2027-01-01T02:00:00Z'
  return {
    me: { code: 'X', label: 'Member', kind, station: 'S01', status: 'active' },
    now,
    packs: [],
    receipts: [],
    people: [],
    stations: [],
    pending: [],
    activity: [],
    repairs: [],
    incidents: [
      {
        id: 'event-01',
        serial: 'PACK-01',
        category: 'damage',
        author: 'D02',
        description: 'A test report',
        station: 'S01',
        status: 'open',
        created: now,
      },
    ],
  }
}
function view(data: Snapshot) {
  return renderToStaticMarkup(<Operations data={data} act={async () => false} busy={false} />)
}
it('driver can respond or appeal but cannot decide', () => {
  const data = snapshot('driver')
  expect(view(data)).toContain('Add statement')
  expect(view(data)).not.toContain('Record decision')
  data.incidents[0].status = 'closed'
  expect(view(data)).toContain('Appeal decision')
  expect(view(data)).not.toContain('Stock audit')
})
it('station may request review without approving its own exception', () => {
  const data = snapshot('station')
  data.incidents[0].category = 'emergency'
  expect(view(data)).toContain('Stock audit')
  expect(view(data)).not.toContain('Approve exception')
  data.me.kind = 'admin'
  expect(view(data)).toContain('Approve exception')
})
it('maintenance view excludes unrelated cases', () => {
  const data = snapshot('repair')
  expect(view(data)).not.toContain('A test report')
  expect(view(data)).toContain('No matching maintenance work.')
})
it('only relevant prior receipts and linked statements count', () => {
  const data = snapshot('admin')
  data.receipts = [
    {
      condition: 'clear',
      confirmed: '2027-01-01T04:00:00Z',
      sender: 'S01',
      receiver: 'D02',
      result: 'issued',
      transfer_id: 'later',
      version: 2,
      serial: 'PACK-01',
    },
  ]
  data.activity = [
    {
      id: 'note',
      serial: 'PACK-01',
      ref: 'another',
      actor: 'D02',
      action: 'statement',
      note: 'Other statement',
      created: data.now,
    },
  ]
  expect(view(data)).toContain('Visible evidence · 33%')
  expect(view(data)).not.toContain('Other statement')
  data.receipts[0].confirmed = '2027-01-01T01:00:00Z'
  data.activity[0].ref = 'event-01'
  expect(view(data)).toContain('Visible evidence · 100%')
  expect(view(data)).toContain('Completeness cannot establish fault.')
})

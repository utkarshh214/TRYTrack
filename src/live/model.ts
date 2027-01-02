export type Role = 'driver' | 'station' | 'admin' | 'repair'
export type Pack = {
  serial: string
  holder: string
  state: string
  version: number
  station: string | null
  condition: string | null
}
export type Transfer = {
  id: string
  serial: string
  sender: string
  receiver: string
  condition: string
  expires: string
  requested: string
}
export type Receipt = Omit<Transfer, 'id' | 'expires' | 'requested'> & {
  transfer_id: string
  confirmed: string
  result: string
  version: number
}
export type Person = {
  code: string
  label: string
  kind: Role
  station: string | null
  status: 'pending' | 'active' | 'disabled' | 'rejected'
}
export type Incident = {
  id: string
  serial: string
  category: 'damage' | 'missing' | 'emergency' | 'mismatch'
  description: string
  author: string
  station: string | null
  status: 'open' | 'closed' | 'appealed'
  created: string
}
export type Repair = {
  id: string
  serial: string
  station: string
  status: 'sent' | 'received' | 'requested' | 'approved' | 'completed'
  created: string
}
export type Activity = {
  id: string
  serial: string | null
  ref: string
  actor: string
  action: string
  note: string
  created: string
}
export type Snapshot = {
  me: Person
  now: string
  stations: { code: string; label: string }[]
  people: Person[]
  packs: Pack[]
  pending: Transfer[]
  receipts: Receipt[]
  incidents: Incident[]
  repairs: Repair[]
  activity: Activity[]
}
export type Act = (cmd: string, payload: Record<string, unknown>) => Promise<boolean>
export type OpsProps = { data: Snapshot; busy: boolean; act: Act }

import { createContext, useContext } from 'react'
export type Role = 'driver' | 'station' | 'repair' | 'admin'
export type Status =
  | 'Available'
  | 'Charging'
  | 'Inspection'
  | 'In use'
  | 'To repair'
  | 'At repair'
  | 'Returning'
  | 'Missing'
  | 'Overdue'
export interface Pack {
  id: string
  status: Status
  holder: string
  location: string
  notes: string[]
  before?: string
  after?: string
}
export interface Case {
  exception?: ExceptionRecord
  recovery?: Recovery
  history?: string[]
  id: string
  pack: string
  type: 'Damage' | 'Missing' | 'Mismatch' | 'Transport'
  date: string
  description: string
  response: string
  decision: string
  appeal: string
  request: string
  reportedBy?: Role
  photo?: string
  minutes?: number
}
export interface Receipt {
  manual?: boolean
  id: string
  pack: string
  kind: 'Issue' | 'Return'
  time: string
  condition: string
}
export interface Demo {
  role: Role
  hi: boolean
  packs: Pack[]
  cases: Case[]
  receipts: Receipt[]
  alerts: string[]
  drafts: string[]
  pending?: {
    expires?: number
    kind: 'Issue' | 'Return'
    pack: string
    condition: string
    by: Role
  }
}
export interface Actions {
  d: Demo
  update: (patch: Partial<Demo>, notification?: string) => void
  scan: (kind?: 'Issue' | 'Return', pack?: string) => void
  report: (pack?: string) => void
  enter: (role: Role) => void
}
export const Context = createContext<Actions | null>(null)
export function useDemo() {
  return useContext(Context)!
}

export interface ExceptionRecord {
  reason: string
  reference: string
  phase: 'Draft' | 'Submitted' | 'Approved' | 'Rejected'
}
export interface Recovery {
  prior: string
  phase: 'Searching' | 'Located' | 'Released'
  site?: string
  condition?: string
}

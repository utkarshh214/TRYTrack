import type { Pack, Role, Status } from '@/demo'

import { station as stationName } from '@/seed'
export { stationName }
export const centreName = 'Sector 16'

const nextStep: Partial<
  Record<Status, { role: Role; next: Status; holder?: string; log: string }>
> = {
  Inspection: {
    role: 'station',
    next: 'To repair',
    log: 'Station requested repair transfer.',
  },
  'To repair': {
    role: 'repair',
    next: 'At repair',
    holder: centreName,
    log: 'Technician confirmed receipt at Sector 16.',
  },
  'At repair': {
    role: 'repair',
    next: 'Returning',
    log: 'Technician approved a return to the station.',
  },
  Returning: {
    role: 'station',
    next: 'Available',
    holder: stationName,
    log: 'Station confirmed receipt after repair.',
  },
}

// Requests reserve the pack. Only receipt by the other role changes custody.
export function transfer(pack: Pack, role: Role, approved = false): Pack {
  const step = nextStep[pack.status]
  if (
    !step ||
    step.role !== role ||
    pack.id === 'B-1042' ||
    pack.holder !==
      (pack.status === 'Returning' || pack.status === 'At repair' ? centreName : stationName) ||
    (pack.status === 'At repair' && !approved)
  )
    return pack
  return {
    ...pack,
    status: step.next,
    holder: step.holder ?? pack.holder,
    location: step.holder ?? pack.location,
    notes: [...pack.notes, step.log],
  }
}

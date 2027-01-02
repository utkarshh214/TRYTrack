import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import { Bell, ArrowUpRight, LogOut, RefreshCw, UserRound } from 'lucide-react'
import { Access, Profile, roles } from './Access'
import { date, Inventory, Pending, Pages, History, openPanel, type T } from './Inventory'
import { Operations } from './Operations'
import { useDesk } from './useDesk'
import type { OpsProps, Snapshot } from './model'

function Activity({ data, t }: { data: Snapshot; t: T }) {
  const [page, set] = useState(0)
  const current = Math.max(0, Math.min(page, Math.ceil(data.activity.length / 6) - 1))
  return (
    <section id="pilot-activity" className="card grid gap-3">
      <h2 className="flex items-center gap-2">
        <Bell />
        {t('Activity & updates', 'गतिविधि और सूचनाएँ')}
      </h2>
      {!data.activity.length && (
        <p className="muted">{t('No activity recorded yet.', 'अभी कोई गतिविधि नहीं।')}</p>
      )}
      {data.activity.slice(current * 6, current * 6 + 6).map((item) => (
        <div className="border-t border-slate-200 pt-3" key={item.id}>
          <strong>
            {item.action.replaceAll('_', ' ')} · {item.serial || item.actor}
          </strong>
          <p className="text-sm">{item.note}</p>
          <small className="muted">
            {date(item.created)} · {item.actor}
          </small>
        </div>
      ))}
      <Pages count={data.activity.length} page={current} go={set} />
    </section>
  )
}
function Workspace({ data, act, busy, t }: OpsProps & { t: T }) {
  const [state, filter] = useState(''),
    [site, scope] = useState(''),
    [profile, open] = useState(false)
  const admin = data.me.kind === 'admin',
    repair = data.me.kind === 'repair',
    driver = data.me.kind === 'driver'
  function jump(id: string) {
    document.getElementById('pilot-' + id)?.scrollIntoView({ block: 'start' })
  }
  function focus(status = '', station = '') {
    filter(status)
    scope(station)
    jump('stock')
  }
  const openCases = data.incidents.filter((i) => i.status !== 'closed')
  const props = { data, act, busy }
  type Tile = [string, number, () => void]
  const tiles: Tile[] = [
    [driver ? t('My packs', 'मेरी बैटरियाँ') : 'Batteries', data.packs.length, () => focus()],
    ...(repair
      ? []
      : [[t('Handovers due', 'लंबित अनुरोध'), data.pending.length, () => jump('pending')] as Tile]),
    [t('Open cases', 'खुले मामले'), openCases.length, () => openPanel('cases')],
  ]
  if (driver)
    tiles.push([t('Recent receipts', 'रसीदें'), data.receipts.length, () => jump('history')])
  if (!driver) {
    for (const status of new Set([
      'available',
      'issued',
      'charging',
      'inspection',
      'missing',
      ...data.packs.map((p) => p.state),
    ])) {
      if (repair && !data.packs.some((p) => p.state === status)) continue
      tiles.push([
        status === 'issued' ? 'In circulation' : status.charAt(0).toUpperCase() + status.slice(1),
        data.packs.filter((p) => p.state === status).length,
        () => focus(status),
      ])
    }
    tiles.push([
      'Active repairs',
      data.repairs.filter((r) => r.status !== 'completed').length,
      () => openPanel('repairs'),
    ])
  }
  if (admin)
    tiles.push(
      [
        'Recovered · recent',
        new Set(data.activity.filter((e) => e.action === 'recover').map((e) => e.serial)).size,
        () => jump('activity'),
      ],
      [
        'Damage cases',
        data.incidents.filter((i) => i.category === 'damage').length,
        () => openPanel('cases', data.incidents.find((i) => i.category === 'damage')?.serial),
      ],
      ['Active stations', data.stations.length, () => jump('stations')],
      [
        'Active drivers',
        data.people.filter((p) => p.status === 'active' && p.kind === 'driver').length,
        () => jump('people'),
      ],
      [
        'Access requests',
        data.people.filter((p) => p.status === 'pending').length,
        () => jump('people'),
      ],
    )
  return (
    <>
      <section className="rounded-3xl bg-teal-950 text-white p-4 sm:p-5">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
          <strong>
            {data.stations.find((s) => s.code === data.me.station)?.label ||
              (admin ? 'Network overview' : data.me.label)}{' '}
            {data.me.station}
          </strong>
          <button
            className="inline-flex items-center gap-2 rounded-xl px-3 min-h-11 bg-white/10 text-sm"
            onClick={() => open(true)}
          >
            <UserRound />
            {t('My profile', 'मेरी प्रोफ़ाइल')}
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {tiles.map(([name, n, action]) => (
            <button
              key={name}
              className="text-left rounded-xl bg-white/10 p-3 hover:bg-white/20"
              onClick={action}
            >
              <span className="flex justify-between items-center">
                <b className="text-2xl">{n}</b>
                <ArrowUpRight color="#8ee8d2" />
              </span>
              <span className="text-sm text-teal-50">{name}</span>
            </button>
          ))}
        </div>
      </section>
      {profile && <Profile {...props} close={() => open(false)} />}
      {repair && <Operations {...props} />}
      <div className={repair ? '' : 'grid grid-cols-1 gap-5 md:grid-cols-2 items-start'}>
        <Inventory {...props} key={state + ':' + site} {...{ t, state, filter, site, scope }} />
        {!repair && <Pending {...props} t={t} />}
      </div>
      {!repair && <Operations {...props} />}
      {admin && (
        <section className="card grid gap-3 scroll-mt-5" id="pilot-stations">
          <h2>Station overview</h2>
          {!data.stations.length && <p>No active stations.</p>}
          {data.stations.map((s) => {
            const packs = data.packs.filter((p) => p.station === s.code)
            return (
              <button
                key={s.code}
                className="flex gap-2 items-center justify-between flex-wrap py-3 border-t border-slate-200 text-left"
                onClick={() => focus('', s.code)}
              >
                <b>
                  {s.label} · {s.code} ↗
                </b>
                <span>
                  {packs.length} packs · {packs.filter((p) => p.state === 'available').length}{' '}
                  available · {openCases.filter((c) => c.station === s.code).length} open cases
                </span>
              </button>
            )
          })}
        </section>
      )}
      {admin && <Access {...props} />}
      <Activity data={data} t={t} />
      {!repair && <History data={data} t={t} />}
    </>
  )
}

export function Desk({ client }: { client: SupabaseClient }) {
  const { data, error, busy, loading, notice, act, refresh, signOut } = useDesk(client)
  const [hi, change] = useState(false)
  const me = data?.me
  const t: T = (en, hindi) => (hi && me?.kind === 'driver' ? hindi : en)
  const missing = me && ['repair', 'station'].includes(me.kind) && !me.station
  return (
    <div className="grid grid-cols-1 gap-5 [overflow-wrap:anywhere]">
      <div className="flex justify-between items-center flex-wrap gap-3">
        <div className="min-w-0">
          <div className="eyebrow">
            Authenticated pilot · {me ? roles[me.kind] || 'Account' : 'Account'}
          </div>
          <h1>{me ? [me.label, me.code].filter(Boolean).join(' · ') : 'Account access'}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {me?.kind === 'driver' && (
            <button className="btn secondary" onClick={() => change(!hi)}>
              {hi ? 'English' : 'हिन्दी'}
            </button>
          )}
          <button className="btn secondary" disabled={loading || busy} onClick={() => refresh()}>
            <RefreshCw className={loading ? 'motion-safe:animate-spin' : ''} />
            {t('Refresh', 'रीफ़्रेश')}
          </button>
          <button className="btn secondary" onClick={() => signOut()}>
            <LogOut />
            {t('Sign out', 'लॉग आउट')}
          </button>
        </div>
      </div>
      {error && (
        <p className="card" role="alert">
          {error}
        </p>
      )}
      {!data && !error && (
        <p className="card" role="status">
          {busy ? 'Signing out…' : 'Loading server records…'}
        </p>
      )}
      {notice && (
        <div className="card sticky top-2 z-10 shadow-md" role="status">
          {notice}
        </div>
      )}
      {data &&
        me &&
        (me.status !== 'active' || missing ? (
          <section className="card grid gap-3" role="status">
            <h2>
              {me.status === 'disabled'
                ? 'Account disabled'
                : me.status === 'rejected'
                  ? 'Access request rejected'
                  : me.status === 'pending'
                    ? 'Waiting for approval'
                    : 'Station assignment required'}
            </h2>
            <p>
              {me.status === 'pending'
                ? 'An administrator needs to review your registration. This screen updates automatically.'
                : 'Contact the network administrator to verify your access.'}
            </p>
          </section>
        ) : (
          <>
            <small className="muted">
              {t(
                'Checks for updates every 5 seconds while visible.',
                'यह पेज हर 5 सेकंड में अपडेट जाँचता है।',
              )}{' '}
              · {date(data.now)}
            </small>
            <Workspace key={[me.code, me.kind, me.station].join('/')} {...{ data, busy, act, t }} />
          </>
        ))}
    </div>
  )
}

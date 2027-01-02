import { useCallback, useEffect, useRef, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Snapshot } from './model'

const offline = 'Connection lost. Records are hidden until you reconnect and refresh.'
function message(error: { code: string; message: string }) {
  if (!navigator.onLine) return offline
  if (error.code === 'P0001') return error.message
  if (['PGRST301', 'PGRST303', '42501'].includes(error.code))
    return 'Access unavailable. Sign out and verify your account.'
  if (error.code === '23505')
    return 'A conflicting record already exists. Review the latest activity.'
  return 'Could not verify the server response. Check your connection and refresh.'
}

export function useDesk(client: SupabaseClient) {
  const [data, show] = useState<Snapshot>()
  const [error, warn] = useState('')
  const [notice, say] = useState('')
  const [busy, block] = useState(false)
  const [loading, load] = useState(false)
  const current = useRef<AbortController | null>(null)
  const leaving = useRef(false)
  const writing = useRef(false)

  // Only one operation may update the snapshot. A mutation supersedes an older poll.
  const refresh = useCallback(async () => {
    if (leaving.current || writing.current || current.current) return
    if (!navigator.onLine) {
      show(undefined)
      warn(offline)
      return
    }
    const request = new AbortController()
    current.current = request
    const timeout = setTimeout(() => request.abort(), 15000)
    load(true)
    try {
      const response = await client
        .rpc('trytrack', { cmd: 'read', payload: {} })
        .abortSignal(request.signal)
      if (leaving.current || current.current !== request) return
      if (response.error || !response.data?.me) {
        show(undefined)
        say('')
        warn(
          response.error
            ? message(response.error)
            : 'Your account has no workspace. Contact your administrator.',
        )
      } else {
        warn('')
        show(response.data as Snapshot)
      }
    } catch {
      if (current.current === request) {
        show(undefined)
        say('')
        warn(offline)
      }
    } finally {
      clearTimeout(timeout)
      if (current.current === request) {
        current.current = null
        load(false)
      }
    }
  }, [client])

  useEffect(() => {
    leaving.current = false
    const sync = () => {
      if (!document.hidden) void refresh()
    }
    function disconnect() {
      current.current?.abort()
      show(undefined)
      say('')
      warn(offline)
    }
    void refresh()
    const timer = setInterval(sync, 5000)
    window.addEventListener('online', sync)
    window.addEventListener('offline', disconnect)
    document.addEventListener('visibilitychange', sync)
    return () => {
      leaving.current = true
      current.current?.abort()
      current.current = null
      clearInterval(timer)
      window.removeEventListener('online', sync)
      window.removeEventListener('offline', disconnect)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [refresh])

  async function act(cmd: string, payload: Record<string, unknown>) {
    if (writing.current || leaving.current || !data || !navigator.onLine) return false
    writing.current = true
    current.current?.abort()
    load(false)
    block(true)
    say('')
    const request = new AbortController()
    current.current = request
    const timeout = setTimeout(() => request.abort(), 20000)
    try {
      const result = await client.rpc('trytrack', { cmd, payload }).abortSignal(request.signal)
      if (leaving.current || current.current !== request) return false
      if (result.error) {
        say(message(result.error))
        return false
      }
      if (!result.data?.status) {
        say('No confirmation received. Check the latest records.')
        return false
      }
      say('Server response · ' + result.data.status)
      return true
    } catch {
      if (!leaving.current) say('Response unavailable. Refresh before retrying.')
      return false
    } finally {
      clearTimeout(timeout)
      if (current.current === request) {
        current.current = null
        writing.current = false
        await refresh()
        if (!writing.current) block(false)
      }
    }
  }
  async function signOut() {
    if (leaving.current) return
    leaving.current = true
    current.current?.abort()
    current.current = null
    show(undefined)
    say('')
    warn('')
    block(true)
    try {
      const result = await client.auth.signOut({ scope: 'local' })
      if (result.error) throw result.error
    } catch {
      leaving.current = false
      writing.current = false
      load(false)
      block(false)
      warn('Could not finish signing out. Reconnect and try again.')
    }
  }
  return { data, error, notice, busy, loading, act, refresh, signOut }
}

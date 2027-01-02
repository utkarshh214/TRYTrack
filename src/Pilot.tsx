/// <reference types="vite/client" />
import { createClient } from '@supabase/supabase-js'
import { useState, useEffect } from 'react'
import { Link } from 'react-router'
import { Desk } from './live/Desk'
import { AuthForm } from './live/AuthForm'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const client =
  url && key?.startsWith('sb_publishable_')
    ? createClient(url, key, { auth: { flowType: 'pkce', detectSessionInUrl: false } })
    : null

const expired =
  'This email link is invalid, expired or already used. Request a new link in this browser.'

export default function Pilot() {
  const [user, set] = useState<string | null | undefined>()
  const [resetFor, reset] = useState<string>()
  const [notice, say] = useState('')
  const [checking, check] = useState(true)
  useEffect(() => {
    if (!client) return
    let mounted = true
    const { data } = client.auth.onAuthStateChange((event, session) => {
      if (!mounted) return
      const id = session?.user.id ?? null
      set(id)
      if (event === 'SIGNED_IN' && id) say('')
      if (event === 'PASSWORD_RECOVERY' && id) reset(id)
      if (event === 'SIGNED_OUT') {
        reset(undefined)
        say('Signed out. Sign in again to access your workspace.')
      }
    })
    // Accept a one-use PKCE code only. The SDK validates the local verifier
    // and supplies PASSWORD_RECOVERY; URL query flags never grant access.
    async function callback() {
      if (!client || location.protocol === 'file:') return
      const params = new URLSearchParams(location.search)
      const hash = new URLSearchParams(location.hash.slice(1))
      const code = params.get('code')
      const bad =
        params.has('error') ||
        params.has('error_code') ||
        hash.has('error') ||
        hash.has('error_code') ||
        hash.has('access_token')
      if (!code && !bad) return
      window.history.replaceState(window.history.state, '', location.pathname)
      if (bad || !code) {
        say(expired)
        return
      }
      const { error } = await client.auth.exchangeCodeForSession(code)
      if (mounted && error) say(expired)
    }
    void callback()
      .catch(() => {
        if (mounted) say('Cannot verify this link. Check your connection and request a new one.')
      })
      .finally(() => {
        if (mounted) check(false)
      })
    return () => {
      mounted = false
      data.subscription.unsubscribe()
    }
  }, [])
  return (
    <main
      className="workspace min-h-screen p-4 sm:p-8"
      style={{ display: 'block', background: 'linear-gradient(130deg,#e0f6ef,#eef5ff)' }}
    >
      <div className="max-w-6xl mx-auto">
        <nav className="flex items-center justify-between gap-3 mb-8">
          <Link className="brand text-2xl" to="/">
            TRYTrack
          </Link>
          <Link to="/login">Sample demo ↗</Link>
        </nav>
        {!client ? (
          <p role="alert" className="card">
            Pilot unavailable. Configure the project URL and publishable key in .env.local and
            rebuild.
          </p>
        ) : checking || user === undefined ? (
          <p role="status" className="card">
            Checking session…
          </p>
        ) : user && resetFor !== user ? (
          <>
            <p role="status">{notice}</p>
            <Desk key={user} client={client} />
          </>
        ) : (
          <AuthForm
            key={user ?? 'visitor'}
            client={client}
            updating={!!user}
            notice={notice}
            clear={() => say('')}
          />
        )}
      </div>
    </main>
  )
}

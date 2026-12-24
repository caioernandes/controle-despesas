import type { Session } from '@supabase/supabase-js'
import { useEffect, useState, type ReactNode } from 'react'
import { startLink } from '../../app/startLink'
import { isDemo } from '../../data/api'
import { supabase } from '../../data/supabase'
import { ForgotPassword } from './ForgotPassword'
import { NewPassword } from './NewPassword'
import { SignIn } from './SignIn'
import { SignUp } from './SignUp'

type View = 'sign-in' | 'sign-up' | 'forgot'

export function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>()
  const [recovering, setRecovering] = useState(false)
  const [view, setView] = useState<View>(startLink.invite !== null ? 'sign-up' : startLink.expired ? 'forgot' : 'sign-in')
  useEffect(() => {
    if (isDemo) return
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      if (event === 'SIGNED_IN') setView('sign-in')
      setSession(next)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  if (isDemo) return children
  if (session === undefined) return <p role="status" className="grid min-h-dvh place-items-center text-muted">Carregando…</p>
  if (session && recovering) return <NewPassword email={session.user.email ?? ''} onDone={() => setRecovering(false)} />
  if (session) return children
  const back = () => setView('sign-in')
  if (view === 'sign-up') return <SignUp invite={startLink.invite} onBack={back} />
  if (view === 'forgot') return <ForgotPassword expired={startLink.expired} onBack={back} />
  return <SignIn onForgot={() => setView('forgot')} onSignUp={() => setView('sign-up')} />
}

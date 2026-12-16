'use client'

import {Dashboard,type Saved} from './customer'
import {useLocale} from './locale'
import { useState } from 'react'
import { createAuthClient } from '@neon/auth/next'

export const authClient = createAuthClient()

export default function Account({list,compare,openPlan}:{list:Saved,compare:()=>void,openPlan:(n:number)=>void}) {
  const {t,ar}=useLocale()
  const { data, isPending, refetch } = authClient.useSession()
  const [register, setRegister] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const email = String(fields.get('email')).trim()
    const password = String(fields.get('password'))
    setBusy(true)
    setMessage('')
    try {
      const result = data?.user
        ? await authClient.signOut()
        : register
          ? await authClient.signUp.email({ name: String(fields.get('name')).trim(), email, password })
          : await authClient.signIn.email({ email, password })
      if (result.error) {
        setMessage(result.error.message || 'Please try again.')
      } else {
        setRegister(false)
        await refetch()
      }
    } catch {
      setMessage('Unable to reach Neon Auth. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  if (isPending) return <p role="status">{t('Checking session…')}</p>
  const user = data?.user
  const action = user ? 'Sign out' : register ? 'Create account' : 'Sign in'
  return <>{user&&<Dashboard list={list} compare={compare} openPlan={openPlan}/>}<form onSubmit={submit}>
    {user ? <><p className="break-all">{t('Signed in as')} {user.email}</p>
      <a className="whatsapp" href="/admin">{ar?'دخول الموظفين':'Staff workspace'} ↗</a></> : <>
      {register && <label>{t('Full name')}<input name="name" autoComplete="name" required maxLength={90} pattern=".*\S.*"/></label>}
      <label>{t('Email address')}<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>
      <label>{t('Password')}<input name="password" type="password" required minLength={8}
        autoComplete={register ? 'new-password' : 'current-password'}/></label>
    </>}
    <p role="status">{t(message)}</p>
    <button className="cream" disabled={busy}>{t(busy ? 'Please wait…' : action)}</button>
    {!user && <button type="button" className="link" disabled={busy}
      onClick={() => { setRegister(!register); setMessage('') }}>
      {t(register ? 'Already registered? Sign in' : 'Create an account')}
    </button>}
  </form></>
}

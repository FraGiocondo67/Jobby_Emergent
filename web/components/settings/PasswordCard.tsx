'use client'

/**
 * Cambio password (condiviso cliente/fornitore): solo lato client con
 * supabase.auth.updateUser({ password }), nessuna chiamata backend.
 * L'email resta in sola lettura: cambiarla con una PATCH /profile
 * disallineerebbe login (Supabase Auth) e profilo (public.users), serve il
 * flusso dedicato di cambio email di Supabase, non ancora presente.
 */
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useT } from '@/lib/LanguageContext'

const MIN_LEN = 8

export default function PasswordCard({ email }: { email: string }) {
  const t = useT()
  const [pwd, setPwd] = useState('')
  const [confirmPwd, setConfirmPwd] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setMsg(null)
    if (pwd.length < MIN_LEN) return setMsg({ ok: false, text: t('ui.settings.pwdMin', { n: MIN_LEN }) })
    if (pwd !== confirmPwd) return setMsg({ ok: false, text: t('ui.settings.pwdMismatch') })
    if (!window.confirm(t('ui.settings.pwdConfirm'))) return
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: pwd })
    setBusy(false)
    if (error) {
      const text = /different from the old/i.test(error.message)
        ? t('ui.settings.pwdSame')
        : /reauthentication|recent login/i.test(error.message)
          ? t('ui.settings.pwdReauth')
          : /weak|pwned|characters/i.test(error.message)
            ? t('ui.settings.pwdWeak')
            : t('ui.settings.pwdFailed')
      return setMsg({ ok: false, text })
    }
    setPwd('')
    setConfirmPwd('')
    setMsg({ ok: true, text: t('ui.settings.pwdUpdated') })
  }

  return (
    <form onSubmit={submit} className="card space-y-3">
      <h2 className="font-semibold text-jobby-navy">{t('ui.settings.access')}</h2>
      <div>
        <label className="block text-sm font-medium">{t('ui.settings.email')}</label>
        <input className="input bg-gray-50 text-gray-500" value={email} readOnly />
        <p className="mt-1 text-xs text-gray-500">{t('ui.settings.emailReadonly')}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium">{t('ui.settings.newPassword')}</label>
          <input
            type="password"
            className="input"
            value={pwd}
            onChange={(e) => setPwd(e.target.value)}
            autoComplete="new-password"
            minLength={MIN_LEN}
          />
        </div>
        <div>
          <label className="block text-sm font-medium">{t('ui.settings.repeatPassword')}</label>
          <input
            type="password"
            className="input"
            value={confirmPwd}
            onChange={(e) => setConfirmPwd(e.target.value)}
            autoComplete="new-password"
          />
        </div>
      </div>
      {msg && <p className={`text-sm ${msg.ok ? 'text-green-700' : 'text-red-600'}`}>{msg.text}</p>}
      <button type="submit" disabled={busy || !pwd} className="btn-primary text-sm">
        {busy ? t('ui.settings.updating') : t('ui.settings.changePassword')}
      </button>
    </form>
  )
}
